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
import { ChecklistService } from "../checklist/checklist.service.js";
import {
  checkCitations,
  NOT_AVAILABLE,
  recordFacts,
  UNAVAILABLE,
} from "./answer.js";
import type { Question } from "./assistant.schemas.js";
import {
  conversationView,
  messageParts,
  messageView,
} from "./assistant.views.js";
import { LlmProvider } from "./llm-provider.js";
import { RateLimit } from "./rate-limit.js";
import { retrieve, type Passage } from "./retrieval.js";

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

  // Saves the question and an empty answer, so a question is never lost.
  async ask(user: CurrentUser, businessId: string, request: Question) {
    const { question, requirementId, conversationId } = request;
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
      return { reply, question };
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
    { reply, question }: { reply: Message; question: string },
    onText: (text: string) => void,
  ) {
    try {
      await this.write(user, reply, question, onText);
    } catch (error) {
      this.log.error(`Could not answer message ${reply.id}`, error);
      await this.db.message.update({
        where: { id: reply.id },
        data: { status: "failed", content: UNAVAILABLE },
      });
    }
    const row = await this.db.message.findUniqueOrThrow({
      where: { id: reply.id },
      include: messageParts,
    });
    return messageView(this.db, row);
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
    const passages = await retrieve(this.db, question, cited);
    const facts = recordFacts(question, entries, requirementId);

    // With no passage the model is never called (REQ-ASST-3).
    let text = "";
    let sources: number[] = [];
    if (passages.length) {
      for await (const piece of this.provider.answer(question, passages)) {
        text += piece;
        onText(text);
      }
      ({ text, cited: sources } = checkCitations(text, passages.length));
    }

    await this.db.message.update({
      where: { id: reply.id },
      data: {
        content: text || (facts.length ? "" : NOT_AVAILABLE),
        status: text || facts.length ? "done" : "not_available",
        facts,
        modelUsed: passages.length ? this.provider.name : null,
        citations: {
          create: this.citations(user, businessId, passages, sources),
        },
      },
    });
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
