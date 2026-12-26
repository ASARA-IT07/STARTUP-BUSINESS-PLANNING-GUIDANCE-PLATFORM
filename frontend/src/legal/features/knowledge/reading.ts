import type { Citation } from "@/legal/types/common";
import type { Provision } from "@/legal/types/source";

export function matches(query: string, ...texts: string[]) {
  const needle = query.trim().toLocaleLowerCase();
  return needle !== "" && texts.join(" ").toLocaleLowerCase().includes(needle);
}

export const provisionPath = (sourceId: string, provisionId: string) =>
  `/legal/knowledge/${sourceId}/provisions/${provisionId}`;

export const citationPath = (citation: Citation) =>
  provisionPath(citation.sourceId, citation.provisionId);

export const provisionName = ({ kind, number, heading }: Provision) =>
  `${kind === "part" ? "Part" : "s."} ${number}: ${heading}`;

// Previous and next sections; parts are only headings, so they are skipped.
export function neighbours(provisions: Provision[], id: string) {
  const sections = provisions.filter((p) => p.kind === "section");
  const at = sections.findIndex((p) => p.id === id);
  return {
    previous: at > 0 ? sections[at - 1] : undefined,
    next: at >= 0 ? sections[at + 1] : undefined,
  };
}
