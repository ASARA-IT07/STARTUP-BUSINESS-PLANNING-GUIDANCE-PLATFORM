import { describe, expect, it } from "vitest";
import {
  checkCitations,
  claimsTooMuch,
  sentenceEnd,
  recordFacts,
  searchTerms,
  UNCERTAIN,
} from "./answer.js";

describe("search terms", () => {
  it("keeps the telling words only, and nothing that could be a command", () => {
    expect(searchTerms("What is the premises-permit rule?")).toEqual([
      "premises",
      "permit",
    ]);
    expect(searchTerms("a | b & !(c)")).toEqual([]);
  });
});

describe("citation check", () => {
  it("keeps citations that point at a passage", () => {
    expect(checkCitations("One [1]. Two [2].", 2)).toEqual({
      text: "One [1]. Two [2].",
      cited: [1, 2],
    });
  });

  it("removes one that does not, and says so", () => {
    expect(checkCitations("One [1]. Invented [7].", 2)).toEqual({
      text: `One [1]. Invented.\n\n${UNCERTAIN}`,
      cited: [1],
    });
  });

  it("warns about an answer that cites nothing", () => {
    expect(checkCitations("Trust me.", 2).text).toContain(UNCERTAIN);
  });
});

describe("record facts", () => {
  const entry = (id: string, status: string, applicability = "applies") => ({
    item: { status, applicability },
    requirement: { id, title: `Duty ${id}` },
  });
  const entries = [
    entry("1", "Completed"),
    entry("2", "Not started"),
    entry("3", "Not started", "unknown"),
  ];

  it("counts only what applies", () => {
    expect(recordFacts("What is outstanding?", entries, null)).toEqual([
      "1 of 2 applicable requirements are marked Completed.",
      "Duty 2: Not started.",
    ]);
    expect(recordFacts("What is a permit?", entries, null)).toEqual([]);
  });

  it("speaks about the requirement asked from", () => {
    expect(recordFacts("Tell me more", entries, "3")).toEqual([
      'It is not yet known whether "Duty 3" applies to you.',
    ]);
  });
});

describe("claims", () => {
  it("catches verdicts about the business or its papers", () => {
    for (const text of [
      "Your business is compliant.",
      "You are now in compliance with the Act.",
      "This certificate is legally approved.",
    ])
      expect(claimsTooMuch(text)).toBe(true);
  });

  it("leaves ordinary wording alone", () => {
    for (const text of [
      "Records must be kept in compliance with section 2 [1].",
      "A permit must be approved before trading [1].",
    ])
      expect(claimsTooMuch(text)).toBe(false);
  });

  it("finds where the last sentence ends", () => {
    expect(sentenceEnd("One [1]. Two is not fin")).toBe(8);
    expect(sentenceEnd("No end yet")).toBe(0);
  });
});
