// What publishing a version does to requirements and checklists. No storage here.
import type { BusinessSummary } from "@/legal/types/business";
import type { RequirementDraft } from "@/legal/types/curator";
import type {
  Applicability,
  ApplicabilityRule,
  ChecklistItem,
  LegalRequirement,
} from "@/legal/types/requirement";
import type { Provision } from "@/legal/types/source";

export type Facts = Record<string, string>;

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

interface Input {
  sourceId: string;
  drafts: RequirementDraft[];
  provisions: Provision[];
  requirements: LegalRequirement[];
  checklist: ChecklistItem[];
  businesses: BusinessSummary[];
  facts: (business: BusinessSummary) => Facts;
  today: string;
}

// Changes `requirements` and `checklist` in place; returns the items it touched.
export function publishRequirements({
  sourceId,
  drafts,
  provisions,
  requirements,
  checklist,
  businesses,
  facts,
  today,
}: Input): ChecklistItem[] {
  const touched: ChecklistItem[] = [];
  const wording = (requirement: LegalRequirement) =>
    requirement.citations
      .map((c) => provisions.find((p) => p.id === c.provisionId))
      .map((p) => (p ? `${p.heading}\n${p.text}` : ""))
      .sort()
      .join("\n");
  const note = (item: ChecklistItem, text: string) => {
    item.history.push({ id: crypto.randomUUID(), at: today, text });
    item.updatedAt = today;
    touched.push(item);
  };
  const place = (item: ChecklistItem, requirement: LegalRequirement) => {
    const business = businesses.find((b) => b.businessId === item.businessId)!;
    const found = applicability(requirement.applicabilityRule, facts(business));
    item.applicability = found.result;
    item.reasonText = found.reason;
    if (found.result === "not_applicable") {
      item.status = "Not applicable";
      item.completedAt = null;
    } else if (item.status === "Not applicable") item.status = "Not started";
  };

  const kept = new Set<string>();
  for (const draft of drafts) {
    const content: LegalRequirement & {
      versionId?: string;
      basedOn?: string | null;
    } = structuredClone(draft);
    delete content.versionId;
    delete content.basedOn;
    const old = requirements.find((r) => r.id === draft.basedOn);
    if (old) {
      kept.add(old.id);
      const changed =
        wording(old) !== wording(draft) ||
        JSON.stringify(old.evidenceRules) !==
          JSON.stringify(draft.evidenceRules);
      const ruleChanged =
        JSON.stringify(old.applicabilityRule) !==
        JSON.stringify(draft.applicabilityRule);
      const { id, code, createdAt, stepOrder } = old;
      Object.assign(old, content, {
        id,
        code,
        createdAt,
        stepOrder,
        status: "Published",
        updatedAt: today,
      });
      for (const item of checklist.filter((i) => i.requirementId === id)) {
        if (ruleChanged) place(item, old);
        if (changed) item.guidanceUpdated = true;
        if (changed || ruleChanged)
          note(item, "Guidance updated by a new version");
      }
    } else {
      const id = `req-${crypto.randomUUID()}`;
      const added: LegalRequirement = {
        ...content,
        id,
        code: id.toUpperCase(),
        status: "Published",
        updatedAt: today,
      };
      requirements.push(added);
      kept.add(id);
      for (const { businessId } of businesses) {
        const item: ChecklistItem = {
          id: `item-${crypto.randomUUID()}`,
          businessId,
          requirementId: id,
          createdAt: today,
          updatedAt: today,
          createdBy: added.createdBy,
          isDemo: added.isDemo,
          status: "Not started",
          applicability: "applies",
          reasonText: "",
          completedAt: null,
          history: [],
        };
        place(item, added);
        checklist.push(item);
        note(item, "Added to your checklist");
      }
    }
  }

  // Anything from this source that the new version no longer has is retired.
  for (const requirement of requirements) {
    if (
      !kept.has(requirement.id) &&
      requirement.status === "Published" &&
      requirement.citations.some((c) => c.sourceId === sourceId)
    ) {
      requirement.status = "Archived";
      requirement.updatedAt = today;
    }
  }
  return touched;
}
