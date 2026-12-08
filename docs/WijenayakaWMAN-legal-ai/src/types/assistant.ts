import type { KnowledgeSourceCitation } from "@/types/knowledge-base";

export type AssistantMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  text: string;
  citations: KnowledgeSourceCitation[];
  createdAt: string;
};

export type AssistantResponse = {
  text: string;
  citations: KnowledgeSourceCitation[];
  isMock: true;
};
