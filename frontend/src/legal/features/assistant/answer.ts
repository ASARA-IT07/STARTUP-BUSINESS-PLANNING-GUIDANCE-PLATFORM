import { isApplicable, progress } from "@/legal/features/checklist/summary";
import type { ChecklistEntry } from "@/legal/types/requirement";
import type {
  LegalSource,
  Provision,
  SourceVersion,
} from "@/legal/types/source";

// A stand-in for real retrieval (phase B8): it matches words, it does not understand.
export interface Passage {
  source: LegalSource;
  version: SourceVersion;
  provision: Provision;
}

export const NOT_AVAILABLE =
  "Not available. I found no published source that answers this. I only answer legal questions from published sources.";
export const UNAVAILABLE = "Assistant unavailable, try again.";

// A rough stem, so that "registering" and "permits" still match.
const stem = (word: string) =>
  word.length > 4 ? word.replace(/(ing|s)$/, "") : word;

// Words too common to show what a question is about.
const IGNORE = new Set(
  "the a an and or of to in on for is are am be do does did i my me we our you your it this that what when where which who how why can could should must need with about from have has tell please demo business fictional wording act law rule real duty create"
    .split(" ")
    .map(stem),
);

export function keywords(text: string) {
  const words = text.toLocaleLowerCase().match(/[a-z]+/g) ?? [];
  return new Set(words.map(stem).filter((w) => w.length > 2 && !IGNORE.has(w)));
}

// Passages sharing words with the question, best first. cited ones always count.
export function retrieve(
  question: string,
  passages: Passage[],
  cited: string[] = [],
) {
  const asked = keywords(question);
  return passages
    .map((passage) => {
      const { heading, text } = passage.provision;
      const found = keywords(`${heading} ${text}`);
      const score =
        [...asked].filter((w) => found.has(w)).length +
        (cited.includes(passage.provision.id) ? 10 : 0);
      return { passage, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((row) => row.passage);
}

const ABOUT_RECORDS =
  /\b(status|outstanding|pending|left|overdue|checklist|completed|done)\b/i;

// Facts from the checklist. These are records, not legal claims.
export function recordFacts(
  question: string,
  entries: ChecklistEntry[],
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
  const { done, applicable } = progress(entries);
  const open = entries.filter(
    (e) => isApplicable(e) && e.item.status !== "Completed",
  );
  return [
    `${done} of ${applicable} applicable requirements are marked Completed.`,
    ...open.map((e) => `${e.requirement.title}: ${e.item.status}.`),
  ];
}

export function composeAnswer(passages: Passage[]) {
  if (passages.length === 0) return "";
  return [
    "The published sources say:",
    ...passages.map(
      ({ provision }, i) =>
        `${provision.heading}: ${provision.text} [${i + 1}]`,
    ),
  ].join("\n\n");
}
