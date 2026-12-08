export type KnowledgePublicationStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "PUBLISHED";

export type KnowledgeSource = {
  id: string;
  documentId: string;
  title: string;
  documentType: string;
  issuingAuthority: string;
  publicationDate: string | null;
  effectiveDate: string | null;
  version: string;
  status: KnowledgePublicationStatus;
  category: string;
  summary: string;
  provisions: string[];
  sourceClassification: string;
  updatedAt: string;
  reviewedAt: string | null;
  demonstrationOnly: boolean;
};

export type KnowledgeSourceCitation = {
  sourceId: string;
  title: string;
  authority: string;
  provision: string | null;
};
