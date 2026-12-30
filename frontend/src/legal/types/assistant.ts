import type { BusinessOwned, Citation } from "@/legal/types/common";

export interface Conversation extends BusinessOwned {
  title: string;
  archivedAt: string | null;
  // Pinned conversations are listed first.
  pinned: boolean;
  lastMessageAt: string;
}

export interface Message extends BusinessOwned {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  status: "streaming" | "done" | "failed" | "not_available";
  citations: (Citation & { versionDate: string })[];
  // Checklist facts, shown apart from legal claims.
  facts?: string[];
  // The requirement the question was asked about.
  requirementId?: string | null;
}

export interface Question {
  conversationId: string | null;
  question: string;
  requirementId: string | null;
  // The hour on the user's clock, so a greeting fits their time of day.
  localHour?: number;
}

export interface FeedbackInput {
  rating?: "helpful" | "not_helpful" | null;
  issueType?: string | null;
  comment: string;
}

export interface AnswerFeedback extends BusinessOwned {
  messageId: string;
  rating: "helpful" | "not_helpful" | null;
  issueType: string | null;
  comment: string;
  status: "open" | "resolved";
}
