import { getPublishedLegalSourceDocuments } from "@/services/mock/document-service";
import type { DocumentRecord } from "@/types/documents";
import type { KnowledgeSource } from "@/types/knowledge-base";

export function toKnowledgeSource(document: DocumentRecord): KnowledgeSource {
  return {
    id: document.id,
    documentId: document.id,
    title: document.title,
    documentType: document.category || "Unclassified source",
    issuingAuthority: document.issuingAuthority,
    publicationDate: document.publicationDate || null,
    effectiveDate: document.effectiveDate || null,
    version: document.version || "Not specified",
    status: "PUBLISHED",
    category: document.category || "Uncategorised",
    summary: document.summary,
    provisions: document.provisions,
    sourceClassification: document.sourceClassification,
    updatedAt: document.createdAt,
    reviewedAt: document.reviewedAt,
    demonstrationOnly: true,
  };
}

export function listPublishedKnowledgeSources(): KnowledgeSource[] {
  return getPublishedLegalSourceDocuments().map(toKnowledgeSource);
}

export function getPublishedKnowledgeSource(
  sourceId: string,
): KnowledgeSource | undefined {
  return listPublishedKnowledgeSources().find(
    (source) => source.id === sourceId,
  );
}
