import { listPublishedKnowledgeSources } from "@/services/mock/knowledge-base-service";
import type { AssistantResponse } from "@/types/assistant";

const ignoredTerms = new Set([
  "what",
  "when",
  "where",
  "which",
  "does",
  "this",
  "that",
  "with",
  "from",
  "about",
  "please",
  "tell",
  "show",
  "find",
  "need",
  "have",
  "into",
  "your",
  "there",
  "legal",
  "law",
  "requirement",
  "requirements",
]);

export async function getMockAssistantResponse(
  question: string,
): Promise<AssistantResponse> {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 300));
  const sources = listPublishedKnowledgeSources();
  if (sources.length === 0) {
    return {
      text: "There are no published sources to search yet. Private owner evidence is not included.",
      citations: [],
      isMock: true,
    };
  }

  const terms = question
    .toLocaleLowerCase()
    .match(/[a-z0-9]{3,}/g)
    ?.filter((term) => !ignoredTerms.has(term)) ?? [];
  const matches = terms.length === 0
    ? []
    : sources.filter((source) => {
        const searchableText = [
          source.title,
          source.issuingAuthority,
          source.category,
          source.sourceClassification,
          source.summary,
          ...source.provisions,
        ]
          .join(" ")
          .toLocaleLowerCase();
        return terms.some((term) => searchableText.includes(term));
      });

  if (matches.length === 0) {
    return {
      text: "No published source metadata matched your search. I can’t interpret legal text or use private documents.",
      citations: [],
      isMock: true,
    };
  }

  return {
    text: "These source records matched your search terms. This is a metadata match, not a legal interpretation; confirm current status with the issuing authority or a qualified adviser.",
    citations: matches.map((source) => ({
      sourceId: source.id,
      title: source.title,
      authority: source.issuingAuthority,
      provision:
        source.provisions.find((provision) =>
          terms.some((term) => provision.toLocaleLowerCase().includes(term)),
        ) ?? null,
    })),
    isMock: true,
  };
}
