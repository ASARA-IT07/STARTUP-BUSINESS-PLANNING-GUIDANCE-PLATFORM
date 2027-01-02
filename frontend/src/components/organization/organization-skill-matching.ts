import type { SkillMatchSuggestion } from "./organization-api";

function normalizeSkillName(value: string): string {
  return value.trim().toLowerCase();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function findMissingRequiredSkills(
  requiredSkills: string[],
  memberSkills: string[],
): string[] {
  const available = new Set(memberSkills.map(normalizeSkillName));
  return requiredSkills.filter(
    (skill) => !available.has(normalizeSkillName(skill)),
  );
}

export function validateSkillMatchResponse(
  value: unknown,
  memberSkills: string[],
  unmatchedRequiredSkills: string[],
): SkillMatchSuggestion[] {
  if (!isRecord(value) || !Array.isArray(value.suggestions)) {
    throw new Error("The skill-match service returned an invalid response.");
  }

  const memberSkillNames = new Map(
    memberSkills.map((skill) => [normalizeSkillName(skill), skill]),
  );
  const requiredSkillNames = new Map(
    unmatchedRequiredSkills.map((skill) => [normalizeSkillName(skill), skill]),
  );
  const suggestions: SkillMatchSuggestion[] = [];
  const seenPairs = new Set<string>();

  for (const candidate of value.suggestions) {
    if (
      !isRecord(candidate) ||
      typeof candidate.memberSkill !== "string" ||
      typeof candidate.requiredSkill !== "string" ||
      typeof candidate.explanation !== "string" ||
      !candidate.explanation.trim()
    ) {
      continue;
    }

    const memberSkill = memberSkillNames.get(
      normalizeSkillName(candidate.memberSkill),
    );
    const requiredSkill = requiredSkillNames.get(
      normalizeSkillName(candidate.requiredSkill),
    );
    if (
      !memberSkill ||
      !requiredSkill ||
      normalizeSkillName(memberSkill) === normalizeSkillName(requiredSkill)
    ) {
      continue;
    }

    const pairKey = JSON.stringify([
      normalizeSkillName(memberSkill),
      normalizeSkillName(requiredSkill),
    ]);
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    suggestions.push({
      memberSkill,
      requiredSkill,
      explanation: candidate.explanation.trim(),
    });
  }

  return suggestions;
}

export function applySkillMatchSuggestions(
  missingSkills: string[],
  suggestions: SkillMatchSuggestion[],
): string[] {
  const coveredSkills = new Set(
    suggestions.map((suggestion) =>
      normalizeSkillName(suggestion.requiredSkill),
    ),
  );
  return missingSkills.filter(
    (skill) => !coveredSkills.has(normalizeSkillName(skill)),
  );
}
