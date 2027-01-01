import type { ChecklistEntry } from "@/legal/types/requirement";

export const ALL = "All";

export const isApplicable = ({ item }: ChecklistEntry) =>
  item.applicability === "applies" && item.status !== "Not applicable";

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

const FACT_NAMES: Record<string, string> = {
  businessType: "what your business mainly sells",
  location: "where your business is",
  stage: "the stage your business is at",
  sells: "whether you sell products or services",
  revenueModel: "how you earn money",
  employeeCount: "how many people you employ",
  handlesFood: "whether you handle food",
  handlesAlcohol: "whether you handle alcohol",
  importsExports: "whether you import or export goods",
  handlesCustomerData: "whether you keep customers' personal details",
};

// The stored reason names the missing facts by their code names; people read words.
export function plainReason(reason: string) {
  const missing = /^Tell us about: (.+)\.$/.exec(reason)?.[1];
  if (!missing) return reason;
  const names = missing.split(", ").map((fact) => FACT_NAMES[fact] ?? fact);
  return `We cannot tell yet if this applies to you. Not known: ${names.join("; ")}.`;
}

export const categories = (entries: ChecklistEntry[]) =>
  [...new Set(entries.map((e) => e.requirement.category))].sort();

export function filterEntries(
  entries: ChecklistEntry[],
  filters: { category: string; status: string },
) {
  return entries.filter(({ item, requirement }) => {
    // An unknown item has no real status yet, so a status filter never matches it.
    const statusMatches =
      filters.status === ALL ||
      (item.applicability !== "unknown" && item.status === filters.status);
    return (
      statusMatches &&
      (filters.category === ALL || requirement.category === filters.category)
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
