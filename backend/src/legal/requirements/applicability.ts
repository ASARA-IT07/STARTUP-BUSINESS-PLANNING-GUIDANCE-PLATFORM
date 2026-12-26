import type { BusinessSummary } from "../business/business-context.js";

// Plain rules, no AI. The same logic as the frontend's features/review/publish.ts.
export interface ApplicabilityRule {
  allOf: { fact: string; equals: string }[];
}
export type Facts = Record<string, string>;
export type Applicability = "applies" | "unknown" | "not_applicable";

// The facts rules can test. An unanswered one is left out, never guessed.
export function businessFacts({
  type,
  location,
  stage,
  classification,
}: BusinessSummary): Facts {
  const facts: Facts = {};
  const known = { businessType: type, location, stage, ...classification };
  for (const [fact, value] of Object.entries(known)) {
    if (value === null || value === "") continue;
    facts[fact] =
      typeof value === "boolean" ? (value ? "yes" : "no") : String(value);
  }
  return facts;
}

// A mismatch settles it; otherwise any missing fact leaves it unknown.
export function applicability(
  rule: ApplicabilityRule,
  facts: Facts,
): { result: Applicability; reason: string } {
  const missing: string[] = [];
  for (const { fact, equals } of rule.allOf) {
    const value = facts[fact];
    if (value === undefined) missing.push(fact);
    else if (value.toLowerCase() !== equals.trim().toLowerCase()) {
      return {
        result: "not_applicable",
        reason: "Your business does not match its conditions.",
      };
    }
  }
  return missing.length
    ? { result: "unknown", reason: `Tell us about: ${missing.join(", ")}.` }
    : { result: "applies", reason: "Matches your business's details." };
}
