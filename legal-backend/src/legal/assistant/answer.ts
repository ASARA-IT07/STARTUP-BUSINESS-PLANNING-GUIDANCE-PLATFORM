// Plain rules around an answer. No AI here.
export const NOT_AVAILABLE =
  "Not available. I found no published source that answers this. I only answer legal questions from published sources.";
export const UNAVAILABLE = "Assistant unavailable, try again.";
export const UNCERTAIN =
  "Note: part of this answer could not be matched to a published source, so treat it with caution.";

// Words too common to show what a question is about. As in the frontend.
const IGNORE = new Set(
  "the a an and or of to in on for is are am be do does did i my me we our you your it this that what when where which who how why can could should must need with about from have has tell please demo business fictional wording act law rule real duty create".split(
    " ",
  ),
);

// The words worth searching for: letters and digits only.
export function searchTerms(question: string) {
  const words = question.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return [...new Set(words.filter((w) => w.length > 2 && !IGNORE.has(w)))];
}

// Removes any [n] that points at no retrieved passage. An answer that had one,
// or cites nothing at all, gets the uncertainty note.
export function checkCitations(text: string, passageCount: number) {
  const cited = new Set<number>();
  let removed = false;
  const checked = text.replace(/ ?\[(\d+)\]/g, (marker, digits: string) => {
    const n = Number(digits);
    if (n >= 1 && n <= passageCount) {
      cited.add(n);
      return marker;
    }
    removed = true;
    return "";
  });
  return {
    text: removed || !cited.size ? `${checked}\n\n${UNCERTAIN}` : checked,
    cited: [...cited].sort((a, b) => a - b),
  };
}

export interface RecordEntry {
  item: { status: string; applicability: string };
  requirement: { id: string; title: string };
}

const ABOUT_RECORDS =
  /\b(status|outstanding|pending|left|overdue|checklist|completed|done)\b/i;

// Facts from the checklist. These are records, not legal claims.
export function recordFacts(
  question: string,
  entries: RecordEntry[],
  requirementId: string | null,
): string[] {
  const chosen = entries.find((e) => e.requirement.id === requirementId);
  if (chosen) {
    return [
      chosen.item.applicability === "unknown"
        ? `It is not yet known whether "${chosen.requirement.title}" applies to you.`
        : `"${chosen.requirement.title}" is marked ${chosen.item.status} on your checklist.`,
    ];
  }
  if (!ABOUT_RECORDS.test(question)) return [];
  const applicable = entries.filter(
    (e) =>
      e.item.applicability === "applies" && e.item.status !== "Not applicable",
  );
  const open = applicable.filter((e) => e.item.status !== "Completed");
  return [
    `${applicable.length - open.length} of ${applicable.length} applicable requirements are marked Completed.`,
    ...open.map((e) => `${e.requirement.title}: ${e.item.status}.`),
  ];
}
