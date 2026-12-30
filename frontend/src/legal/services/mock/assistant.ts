import {
  composeAnswer,
  NOT_AVAILABLE,
  recordFacts,
  retrieve,
  UNAVAILABLE,
  type Passage,
} from "@/legal/features/assistant/answer";
import { smallTalk } from "@/legal/features/assistant/small-talk";
import type { AssistantService } from "@/legal/services/assistant.service";
import { NotFoundError } from "@/legal/services/errors";
import { saveRows } from "@/legal/services/mock/demo-store";
import { respond } from "@/legal/services/mock/scenario";
import type {
  AnswerFeedback,
  Conversation,
  Message,
} from "@/legal/types/assistant";
import type { ChecklistEntry } from "@/legal/types/requirement";

export const CONVERSATIONS_KEY = "legal.demo.conversations";
export const MESSAGES_KEY = "legal.demo.messages";
export const FEEDBACK_KEY = "legal.demo.feedback";

interface Context {
  conversations: () => Conversation[];
  messages: () => Message[];
  feedback: () => AnswerFeedback[];
  // Published, current passages only.
  passages: () => Passage[];
  businessName: (businessId: string) => string | undefined;
  // Checklist facts only; evidence files are never read.
  entries: (businessId: string) => ChecklistEntry[];
  today: () => string;
  // Test switch that imitates the assistant being down.
  isDown: () => boolean;
  // Delay between words, to look like a streamed answer.
  delay: number;
}

export function createMockAssistant({
  conversations,
  messages,
  feedback,
  passages,
  businessName,
  entries,
  today,
  isDown,
  delay,
}: Context): AssistantService {
  const conversation = (businessId: string, id: string) => {
    const found = conversations().find(
      (c) => c.id === id && c.businessId === businessId,
    );
    if (!found) throw new NotFoundError();
    return found;
  };
  const message = (businessId: string, id: string) => {
    const found = messages().find(
      (m) => m.id === id && m.businessId === businessId,
    );
    if (!found) throw new NotFoundError();
    return found;
  };
  const owned = (businessId: string, prefix: string) => ({
    id: `${prefix}-${crypto.randomUUID()}`,
    businessId,
    createdAt: today(),
    updatedAt: today(),
    createdBy: "demo-user",
    isDemo: true,
  });
  const save = () => {
    saveRows(CONVERSATIONS_KEY, conversations());
    saveRows(MESSAGES_KEY, messages());
  };

  // Fills in an assistant message, sending the text word by word.
  const answer = async (
    reply: Message,
    question: string,
    onText: (text: string) => void,
    localHour?: number,
  ) => {
    // Greetings and thanks need no search.
    const chat = smallTalk(question, {
      businessName: businessName(reply.businessId),
      localHour,
    });
    if (chat) {
      onText(chat);
      Object.assign(reply, {
        content: chat,
        status: "done",
        facts: [],
        citations: [],
      } satisfies Partial<Message>);
      save();
      return;
    }
    const list = entries(reply.businessId);
    const requirementId = reply.requirementId ?? null;
    const chosen = list.find((e) => e.requirement.id === requirementId);
    // "this" refers to the requirement the owner came from.
    const cited =
      chosen && /\bthis\b/i.test(question)
        ? chosen.requirement.citations.map((c) => c.provisionId)
        : [];
    const found = isDown() ? [] : retrieve(question, passages(), cited);
    const facts = isDown()
      ? []
      : recordFacts(question, list, chosen ? requirementId : null);
    const text = composeAnswer(found);

    if (delay > 0) {
      const words = text.split(" ");
      for (let i = 1; i <= words.length; i++) {
        onText(words.slice(0, i).join(" "));
        await new Promise((done) => setTimeout(done, delay));
      }
    } else onText(text);

    Object.assign(reply, {
      content: isDown()
        ? UNAVAILABLE
        : text || (facts.length ? "" : NOT_AVAILABLE),
      status: isDown()
        ? "failed"
        : text || facts.length
          ? "done"
          : "not_available",
      facts,
      citations: found.map(({ source, version, provision }, i) => ({
        sourceId: source.id,
        versionId: version.id,
        provisionId: provision.id,
        label: `[${i + 1}] ${source.title}, s. ${provision.number}`,
        versionDate: version.effectiveFrom,
      })),
    } satisfies Partial<Message>);
    save();
  };

  return {
    listConversations: (businessId) =>
      respond(
        () => conversations().filter((c) => c.businessId === businessId),
        [],
      ),
    listMessages: (businessId, conversationId) =>
      respond(() => {
        conversation(businessId, conversationId);
        return messages().filter(
          (m) =>
            m.businessId === businessId && m.conversationId === conversationId,
        );
      }, []),
    ask: async (businessId, request, events) => {
      const question = request.question.trim();
      if (!question) throw new Error("Type a question first.");
      if (question.length > 1000)
        throw new Error("Keep it under 1000 characters.");
      let thread: Conversation;
      if (request.conversationId) {
        thread = conversation(businessId, request.conversationId);
      } else {
        thread = {
          ...owned(businessId, "conv"),
          title: question.length > 60 ? `${question.slice(0, 57)}…` : question,
          archivedAt: null,
          pinned: false,
          lastMessageAt: today(),
        };
        conversations().push(thread);
      }
      thread.lastMessageAt = today();
      const shared = {
        conversationId: thread.id,
        requirementId: request.requirementId,
      };
      const reply: Message = {
        ...owned(businessId, "msg"),
        ...shared,
        role: "assistant",
        content: "",
        status: "streaming",
        citations: [],
      };
      messages().push(
        {
          ...owned(businessId, "msg"),
          ...shared,
          role: "user",
          content: question,
          status: "done",
          citations: [],
        },
        reply,
      );
      // Saved before answering, so a question is never lost.
      save();
      events.onStart(thread.id);
      await answer(reply, question, events.onText, request.localHour);
      return thread.id;
    },
    retry: async (businessId, messageId, onText) => {
      const reply = message(businessId, messageId);
      if (reply.status !== "failed") throw new Error("Nothing to retry.");
      const at = messages().indexOf(reply);
      reply.status = "streaming";
      await answer(reply, messages()[at - 1].content, onText);
    },
    renameConversation: (businessId, id, title) =>
      respond(() => {
        const found = conversation(businessId, id);
        const name = title.trim();
        if (!name || name.length > 80)
          throw new Error("Use a title of 1 to 80 characters.");
        found.title = name;
        save();
        return found;
      }),
    setArchived: (businessId, id, archived) =>
      respond(() => {
        const found = conversation(businessId, id);
        found.archivedAt = archived ? today() : null;
        save();
        return found;
      }),
    pinConversation: (businessId, id) =>
      respond(() => {
        const found = conversation(businessId, id);
        found.pinned = true;
        save();
        return found;
      }),
    unpinConversation: (businessId, id) =>
      respond(() => {
        const found = conversation(businessId, id);
        found.pinned = false;
        save();
        return found;
      }),
    deleteConversation: (businessId, id) =>
      respond(() => {
        conversation(businessId, id);
        // The lists are shared with the store, so rows are removed in place.
        const drop = <T>(rows: T[], gone: (row: T) => boolean) => {
          for (let i = rows.length - 1; i >= 0; i--)
            if (gone(rows[i])) rows.splice(i, 1);
        };
        const theirs = new Set(
          messages()
            .filter((m) => m.conversationId === id)
            .map((m) => m.id),
        );
        drop(feedback(), (f) => theirs.has(f.messageId));
        drop(messages(), (m) => m.conversationId === id);
        drop(conversations(), (c) => c.id === id);
        save();
        saveRows(FEEDBACK_KEY, feedback());
      }),
    listFeedback: (businessId) =>
      respond(() => feedback().filter((f) => f.businessId === businessId), []),
    saveFeedback: (businessId, messageId, input) =>
      respond(() => {
        if (message(businessId, messageId).role !== "assistant")
          throw new Error("Only answers can be rated.");
        if (input.issueType && !input.comment.trim())
          throw new Error("Describe the problem.");
        let found = feedback().find(
          (f) => f.messageId === messageId && f.businessId === businessId,
        );
        if (!found) {
          found = {
            ...owned(businessId, "fdb"),
            messageId,
            rating: null,
            issueType: null,
            comment: "",
            status: "open",
          };
          feedback().push(found);
        }
        Object.assign(found, input, { updatedAt: today() });
        saveRows(FEEDBACK_KEY, feedback());
        return found;
      }),
  };
}
