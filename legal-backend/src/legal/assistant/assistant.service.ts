import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { Message } from "../../generated/prisma/client.js";
import type { CurrentUser } from "../auth/current-user.js";
import { BusinessContext } from "../business/business-context.js";
import { ChecklistService } from "../checklist/checklist.service.js";
import {
  checkCitations,
  claimsTooMuch,
  NO_ANSWER,
  NOT_AVAILABLE,
  recordFacts,
  sentenceEnd,
  UNAVAILABLE,
  WITHHELD,
} from "./answer.js";
import type { Question } from "./assistant.schemas.js";
import {
  conversationView,
  messageParts,
  messageView,
} from "./assistant.views.js";
import { Embedder } from "./embedder.js";
import { LlmProvider, quotePassages } from "./llm-provider.js";
import { RateLimit } from "./rate-limit.js";
import { retrieve, type Passage } from "./retrieval.js";
import { smallTalk } from "./small-talk.js";

// The owner's own conversations. Every lookup uses the business and the person.
// Evidence is never read here.
@Injectable()
export class AssistantService implements OnApplicationBootstrap {
  private readonly log = new Logger("Assistant");

  constructor(
    private readonly db: PrismaService,
    private readonly checklist: ChecklistService,
    private readonly provider: LlmProvider,
    private readonly limit: RateLimit,
    private readonly embedder: Embedder,
    private readonly businesses: BusinessContext,
  ) {}

  // An answer cut off by a restart would otherwise stay "streaming" for ever.
  async onApplicationBootstrap() {
    try {
      await this.db.message.updateMany({
        where: {
          status: "streaming",
          updatedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) },
        },
        data: { status: "failed", content: UNAVAILABLE },
      });
    } catch (error) {
      this.log.error("Could not tidy unfinished answers", error);
    }
  }

  async conversations(user: CurrentUser, businessId: string) {
    const rows = await this.db.conversation.findMany({
      where: { businessId, userId: user.userId },
      orderBy: { lastMessageAt: "desc" },
    });
    return rows.map(conversationView);
  }

  async messages(
    user: CurrentUser,
    businessId: string,
    conversationId: string,
  ) {
    await this.conversation(user, businessId, conversationId);
    const rows = await this.db.message.findMany({
      where: { businessId, conversationId },
      include: messageParts,
      orderBy: { createdAt: "asc" },
    });
    return Promise.all(rows.map((row) => messageView(this.db, row)));
  }

  async rename(
    user: CurrentUser,
    businessId: string,
    conversationId: string,
    title: string,
  ) {
    await this.conversation(user, businessId, conversationId);
    const row = await this.db.conversation.update({
      where: { id: conversationId },
      data: { title },
    });
    return conversationView(row);
  }

  async setArchived(
    user: CurrentUser,
    businessId: string,
    conversationId: string,
    archived: boolean,
  ) {
    await this.conversation(user, businessId, conversationId);
    const row = await this.db.conversation.update({
      where: { id: conversationId },
      data: { archivedAt: archived ? new Date() : null },
    });
    return conversationView(row);
  }

  async setPinned(
    user: CurrentUser,
    businessId: string,
    conversationId: string,
    pinned: boolean,
  ) {
    await this.conversation(user, businessId, conversationId);
    const row = await this.db.conversation.update({
      where: { id: conversationId },
      data: { pinned },
    });
    return conversationView(row);
  }

  // Its messages, sources, ratings and reports go with it (database cascade).
  async remove(user: CurrentUser, businessId: string, conversationId: string) {
    await this.conversation(user, businessId, conversationId);
    await this.db.conversation.delete({ where: { id: conversationId } });
  }

  // Saves the question and an empty answer, so a question is never lost.
  async ask(user: CurrentUser, businessId: string, request: Question) {
    const { question, requirementId, conversationId, localHour } = request;
    // Refused before anything is saved or counted.
    if (conversationId)
      await this.conversation(user, businessId, conversationId);
    if (requirementId)
      await this.checklist.get(user, businessId, requirementId);
    await this.limit.take(user.userId);

    const now = new Date();
    const made = { createdBy: user.userId, isDemo: true, businessId };
    return this.db.$transaction(async (tx) => {
      const thread = conversationId
        ? await tx.conversation.update({
            where: { id: conversationId },
            data: { lastMessageAt: now },
          })
        : await tx.conversation.create({
            data: {
              ...made,
              userId: user.userId,
              title:
                question.length > 60 ? `${question.slice(0, 57)}…` : question,
              lastMessageAt: now,
            },
          });
      const shared = { ...made, conversationId: thread.id, requirementId };
      await tx.message.create({
        data: {
          ...shared,
          createdAt: now,
          role: "user",
          content: question,
          status: "done",
        },
      });
      const reply = await tx.message.create({
        data: {
          ...shared,
          // Just after the question, so it sorts after it.
          createdAt: new Date(now.getTime() + 1),
          role: "assistant",
          content: "",
          status: "streaming",
        },
      });
      return { reply, question, localHour };
    });
  }

  // Only a failed answer can be tried again.
  async retry(user: CurrentUser, businessId: string, messageId: string) {
    const reply = await this.db.message.findFirst({
      where: {
        id: messageId,
        businessId,
        role: "assistant",
        conversation: { userId: user.userId },
      },
    });
    if (!reply) throw new NotFoundException();
    if (reply.status !== "failed")
      throw new ConflictException("Nothing to retry.");
    await this.limit.take(user.userId);
    const { count } = await this.db.message.updateMany({
      where: { id: messageId, status: "failed" },
      data: { status: "streaming", content: "" },
    });
    if (!count) throw new ConflictException("Nothing to retry.");
    const asked = await this.db.message.findFirstOrThrow({
      where: {
        conversationId: reply.conversationId,
        role: "user",
        createdAt: { lt: reply.createdAt },
      },
      orderBy: { createdAt: "desc" },
    });
    return { reply, question: asked.content };
  }

  // Writes the answer, telling onText the whole text so far. Returns it saved.
  async answer(
    user: CurrentUser,
    {
      reply,
      question,
      localHour,
    }: { reply: Message; question: string; localHour?: number },
    onText: (text: string) => void,
  ) {
    try {
      const chat = await this.chat(reply.businessId, question, localHour);
      if (chat) {
        onText(chat);
        await this.db.message.update({
          where: { id: reply.id },
          data: { content: chat, status: "done" },
        });
      } else await this.write(user, reply, question, onText);
    } catch (error) {
      // The reason only: a provider's error object can hold what was sent.
      const reason = error instanceof Error ? error.message : String(error);
      this.log.error(`Could not answer message ${reply.id}: ${reason}`);
      // updateMany: the conversation may have been deleted meanwhile.
      await this.db.message.updateMany({
        where: { id: reply.id },
        data: { status: "failed", content: UNAVAILABLE },
      });
    }
    const row = await this.db.message.findUnique({
      where: { id: reply.id },
      include: messageParts,
    });
    return row ? messageView(this.db, row) : {};
  }

  // A reply to a greeting or thanks, or null for a real question.
  private async chat(businessId: string, question: string, localHour?: number) {
    if (!smallTalk(question)) return null;
    const businessName = await this.businesses.nameOf(businessId);
    return smallTalk(question, { businessName, localHour });
  }

  private async write(
    user: CurrentUser,
    reply: Message,
    question: string,
    onText: (text: string) => void,
  ) {
    const { businessId, requirementId } = reply;
    const entries = await this.checklist.list(user, businessId);
    const chosen = entries.find((e) => e.requirement.id === requirementId);
    // "this" refers to the requirement the owner came from.
    const cited =
      chosen && /\bthis\b/i.test(question)
        ? chosen.requirement.citations.map((c) => c.provisionId)
        : [];
    const passages = await retrieve(this.db, this.embedder, question, cited);
    const facts = recordFacts(question, entries, requirementId);

    // With no passage the model is never called (REQ-ASST-3).
    let text = "";
    let sources: number[] = [];
    let used = passages;
    if (passages.length) {
      const written = await this.generate(question, passages, onText);
      // The model found no answer in them.
      if (written === null) used = [];
      else
        ({ text, cited: sources } = checkCitations(written, passages.length));
    }

    await this.db.message.update({
      where: { id: reply.id },
      data: {
        content: text || (facts.length ? "" : NOT_AVAILABLE),
        status: text || facts.length ? "done" : "not_available",
        facts,
        modelUsed: passages.length ? this.provider.name : null,
        citations: {
          create: this.citations(user, businessId, used, sources),
        },
      },
    });
  }

  // Sends finished sentences only, so a forbidden claim is stopped before it
  // is shown. null means the model found no answer.
  private async generate(
    question: string,
    passages: Passage[],
    onText: (text: string) => void,
  ) {
    let text = "";
    let sent = 0;
    for await (const piece of this.provider.answer(question, passages)) {
      text += piece;
      if (claimsTooMuch(text))
        return `${quotePassages(passages)}\n\n${WITHHELD}`;
      const end = sentenceEnd(text);
      if (end > sent && !text.includes(NO_ANSWER)) {
        sent = end;
        onText(text.slice(0, end));
      }
    }
    if (text.includes(NO_ANSWER)) return null;
    if (!text.trim()) throw new Error("The model returned nothing.");
    onText(text);
    return text;
  }

  // An answer that cited nothing still shows what it was given (REQ-ASST-4).
  private citations(
    user: CurrentUser,
    businessId: string,
    passages: Passage[],
    cited: number[],
  ) {
    const numbers = cited.length ? cited : passages.map((_, i) => i + 1);
    return numbers.map((n) => {
      const passage = passages[n - 1];
      return {
        createdBy: user.userId,
        isDemo: true,
        versionId: passage.versionId,
        provisionId: passage.provisionId,
        chunkId: passage.chunkId,
        label: `[${n}] ${passage.title}, s. ${passage.number}`,
        versionDate: passage.effectiveFrom,
      };
    });
  }

  private async conversation(
    user: CurrentUser,
    businessId: string,
    conversationId: string,
  ) {
    const row = await this.db.conversation.findFirst({
      where: { id: conversationId, businessId, userId: user.userId },
    });
    if (!row) throw new NotFoundException();
    return row;
  }
}
