import { describe, expect, it } from "vitest";
import {
  applySkillMatchSuggestions,
  findMissingRequiredSkills,
  validateSkillMatchResponse,
} from "./organization-skill-matching";

describe("organization skill matching", () => {
  it("keeps case-insensitive exact matches deterministic", () => {
    expect(
      findMissingRequiredSkills(["Communication"], [" communication "]),
    ).toEqual([]);
  });

  it("accepts equivalent names only when both names are in the selected skills", () => {
    const missing = findMissingRequiredSkills(
      ["SEO", "Content strategy"],
      ["Search Engine Optimization"],
    );
    const suggestions = validateSkillMatchResponse(
      {
        suggestions: [
          {
            memberSkill: "Search Engine Optimization",
            requiredSkill: "SEO",
            explanation: "These labels describe the same capability.",
          },
          {
            memberSkill: "Unlisted skill",
            requiredSkill: "Content strategy",
            explanation: "Not from the selected member.",
          },
          {
            memberSkill: "Search Engine Optimization",
            requiredSkill: "Unlisted requirement",
            explanation: "Not from the selected role.",
          },
        ],
      },
      ["Search Engine Optimization"],
      missing,
    );

    expect(applySkillMatchSuggestions(missing, suggestions)).toEqual([
      "Content strategy",
    ]);
  });

  it.each([
    ["Accounting", "Graphic Design"],
    ["Java", "JavaScript"],
  ])("leaves unrelated skill pair %s / %s unmatched", (memberSkill, requiredSkill) => {
    const missing = findMissingRequiredSkills([requiredSkill], [memberSkill]);
    const suggestions = validateSkillMatchResponse(
      { suggestions: [] },
      [memberSkill],
      missing,
    );

    expect(applySkillMatchSuggestions(missing, suggestions)).toEqual([
      requiredSkill,
    ]);
  });

  it("does not use an AI suggestion to replace an exact skill match", () => {
    const missing = findMissingRequiredSkills(["Communication"], [
      "Communication",
    ]);
    const suggestions = validateSkillMatchResponse(
      {
        suggestions: [
          {
            memberSkill: "Communication",
            requiredSkill: "Communication",
            explanation: "Same label.",
          },
        ],
      },
      ["Communication"],
      missing,
    );

    expect(missing).toEqual([]);
    expect(suggestions).toEqual([]);
  });
});
