import type {
  AnswerFeedback,
  Conversation,
  FeedbackInput,
  Message,
  Question,
} from "@/legal/types/assistant";

export interface AssistantService {
  listConversations(businessId: string): Promise<Conversation[]>;
  listMessages(businessId: string, conversationId: string): Promise<Message[]>;
  // Resolves with the conversation ID when the whole answer has arrived.
  ask(
    businessId: string,
    question: Question,
    events: {
      // The question is saved.
      onStart: (conversationId: string) => void;
      // The answer so far.
      onText: (text: string) => void;
    },
  ): Promise<string>;
  retry(
    businessId: string,
    messageId: string,
    onText: (text: string) => void,
  ): Promise<void>;
  renameConversation(
    businessId: string,
    conversationId: string,
    title: string,
  ): Promise<Conversation>;
  setArchived(
    businessId: string,
    conversationId: string,
    archived: boolean,
  ): Promise<Conversation>;
  pinConversation(
    businessId: string,
    conversationId: string,
  ): Promise<Conversation>;
  unpinConversation(
    businessId: string,
    conversationId: string,
  ): Promise<Conversation>;
  // Removes the conversation and its messages for good.
  deleteConversation(businessId: string, conversationId: string): Promise<void>;
  listFeedback(businessId: string): Promise<AnswerFeedback[]>;
  saveFeedback(
    businessId: string,
    messageId: string,
    feedback: FeedbackInput,
  ): Promise<AnswerFeedback>;
}
