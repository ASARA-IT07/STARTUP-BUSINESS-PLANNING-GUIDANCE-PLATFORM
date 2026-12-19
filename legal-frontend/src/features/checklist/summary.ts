import type { ChecklistEntry } from "@/types/requirement";

export const ALL = "All";

export const isApplicable = ({ item }: ChecklistEntry) =>
  item.applicability === "applies" && item.status !== "Not applicable";

export const needsEvidence = ({ requirement }: ChecklistEntry) =>
  requirement.evidenceRules.some((rule) => rule.required);

// "Unknown" and "Not applicable" items are never counted.
export function progress(entries: ChecklistEntry[]) {
  const applicable = entries.filter(isApplicable);
  const done = applicable.filter((e) => e.item.status === "Completed").length;
  return {
    done,
    applicable: applicable.length,
    outstanding: applicable.length - done,
    percent: applicable.length
      ? Math.round((done / applicable.length) * 100)
      : 0,
  };
}

export const categories = (entries: ChecklistEntry[]) =>
  [...new Set(entries.map((e) => e.requirement.category))].sort();

export function filterEntries(
  entries: ChecklistEntry[],
  filters: { query: string; category: string; status: string },
) {
  const query = filters.query.trim().toLocaleLowerCase();
  return entries.filter(({ item, requirement }) => {
    // An unknown item has no real status yet, so a status filter never matches it.
    const statusMatches =
      filters.status === ALL ||
      (item.applicability !== "unknown" && item.status === filters.status);
    const text = `${requirement.title} ${requirement.category} ${requirement.explanation}`;
    return (
      statusMatches &&
      (filters.category === ALL || requirement.category === filters.category) &&
      text.toLocaleLowerCase().includes(query)
    );
  });
}

export function groupEntries(entries: ChecklistEntry[]) {
  const unknown = entries.filter((e) => e.item.applicability === "unknown");
  const known = entries.filter((e) => e.item.applicability !== "unknown");
  const groups = categories(known).map((category) => ({
    category,
    entries: known
      .filter((e) => e.requirement.category === category)
      .sort(
        (a, b) =>
          (a.requirement.stepOrder ?? 0) - (b.requirement.stepOrder ?? 0),
      ),
  }));
  return { unknown, groups };
}
