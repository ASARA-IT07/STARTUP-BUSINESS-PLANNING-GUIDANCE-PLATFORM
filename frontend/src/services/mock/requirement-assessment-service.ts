import {
  isRecord,
  isString,
  readPreviewValue,
  writePreviewValue,
} from "@/services/mock/browser-store";
import { demoRequirementDefinitions } from "@/services/mock/demo-requirements";
import type { BusinessType } from "@/types/business";

const ASSESSMENT_KEY = "requirement-assessment";
const STORAGE_KEY = `asara-legal-preview:v1:${ASSESSMENT_KEY}`;
const ASSESSMENT_CHANGED_EVENT = "asara-legal-preview:assessment-changed";

export type RequirementAssessment = {
  mode: "DEMONSTRATION_ONLY";
  businessType: BusinessType;
  assessedAt: string;
  exampleDefinitionIds: string[];
  note: string;
};

function isAssessment(value: unknown): value is RequirementAssessment {
  return (
    isRecord(value) &&
    value.mode === "DEMONSTRATION_ONLY" &&
    [
      "SOLE_PROPRIETORSHIP",
      "PARTNERSHIP",
      "PRIVATE_COMPANY",
      "PUBLIC_COMPANY",
      "OTHER",
    ].includes(String(value.businessType)) &&
    isString(value.assessedAt) &&
    Array.isArray(value.exampleDefinitionIds) &&
    value.exampleDefinitionIds.every(isString) &&
    isString(value.note)
  );
}

export function runRequirementAssessment(
  businessType: BusinessType,
): RequirementAssessment {
  const assessment: RequirementAssessment = {
    mode: "DEMONSTRATION_ONLY",
    businessType,
    assessedAt: new Date().toISOString(),
    exampleDefinitionIds: demoRequirementDefinitions.map(
      (definition) => definition.id,
    ),
    note:
      "Synthetic examples only. This preview does not determine legal applicability.",
  };
  writePreviewValue(ASSESSMENT_KEY, assessment);
  window.dispatchEvent(new Event(ASSESSMENT_CHANGED_EVENT));
  return assessment;
}

export function getRequirementAssessment(): RequirementAssessment | null {
  return readPreviewValue<RequirementAssessment | null>(
    ASSESSMENT_KEY,
    (value): value is RequirementAssessment | null =>
      value === null || isAssessment(value),
    null,
  );
}

export function subscribeToRequirementAssessment(
  onStoreChange: () => void,
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(ASSESSMENT_CHANGED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(ASSESSMENT_CHANGED_EVENT, onStoreChange);
  };
}

export function getRequirementAssessmentSnapshot(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

export function parseRequirementAssessmentSnapshot(
  snapshot: string | null,
): { assessment: RequirementAssessment | null; error: string } {
  if (snapshot === null) {
    return { assessment: null, error: "" };
  }
  try {
    const value: unknown = JSON.parse(snapshot);
    if (!isAssessment(value)) {
      return {
        assessment: null,
        error: "Saved assessment data has an invalid shape and needs to be cleared.",
      };
    }
    return { assessment: value, error: "" };
  } catch {
    return {
      assessment: null,
      error: "Saved assessment data is invalid JSON and needs to be cleared.",
    };
  }
}
