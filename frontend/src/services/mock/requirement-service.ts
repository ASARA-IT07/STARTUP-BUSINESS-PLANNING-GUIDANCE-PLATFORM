import {
  isRecord,
  isString,
  isStringArray,
  readPreviewValue,
  writePreviewValue,
} from "@/services/mock/browser-store";
import type {
  ChecklistRequirement,
  RequirementDefinition,
  RequirementDefinitionStatus,
  RequirementStatus,
} from "@/types/requirements";
import type { BusinessProfile } from "@/types/business";
import type { DocumentRecord } from "@/types/documents";
import { demoRequirementDefinitions } from "@/services/mock/demo-requirements";

const DEFINITIONS_KEY = "approved-requirement-definitions";
const PROGRESS_KEY = "checklist-progress";
const DEFINITION_STATUSES: RequirementDefinitionStatus[] = [
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "REJECTED",
  "DEMONSTRATION",
];
const REQUIREMENT_STATUSES: RequirementStatus[] = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "EVIDENCE_SUBMITTED",
  "UNDER_REVIEW",
  "COMPLETED",
  "REJECTED",
  "NOT_APPLICABLE",
];

function isRequirementDefinition(
  value: unknown,
): value is RequirementDefinition {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isString(value.id) &&
    isString(value.title) &&
    isString(value.simpleExplanation) &&
    isString(value.whyItApplies) &&
    isStringArray(value.ownerActions) &&
    Array.isArray(value.evidence) &&
    value.evidence.every(
      (item) =>
        isRecord(item) &&
        (item.id === undefined || isString(item.id)) &&
        isString(item.description) &&
        typeof item.required === "boolean",
    ) &&
    isString(value.category) &&
    isString(value.status) &&
    DEFINITION_STATUSES.some((status) => status === value.status) &&
    isString(value.sourceId) &&
    isString(value.sourceTitle) &&
    isString(value.sourceAuthority) &&
    isString(value.sourceSection) &&
    isString(value.verifiedAt) &&
    isStringArray(value.applicableBusinessTypes) &&
    value.applicableBusinessTypes.every((businessType) =>
      [
        "SOLE_PROPRIETORSHIP",
        "PARTNERSHIP",
        "PRIVATE_COMPANY",
        "PUBLIC_COMPANY",
        "OTHER",
      ].includes(businessType),
    ) &&
    typeof value.requiresReview === "boolean" &&
    (value.isDemonstration === undefined ||
      typeof value.isDemonstration === "boolean")
  );
}

function isDefinitionArray(
  value: unknown,
): value is RequirementDefinition[] {
  return Array.isArray(value) && value.every(isRequirementDefinition);
}

function isProgressRecord(
  value: unknown,
): value is Record<string, RequirementStatus> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (status) =>
        isString(status) &&
        REQUIREMENT_STATUSES.some((validStatus) => validStatus === status),
    )
  );
}

export function getApprovedRequirementDefinitions(): RequirementDefinition[] {
  return readPreviewValue(DEFINITIONS_KEY, isDefinitionArray, []).filter(
    (definition) =>
      definition.status === "APPROVED" && hasVerifiedSource(definition),
  );
}

function hasVerifiedSource(definition: RequirementDefinition): boolean {
  const sourceDetails = [
    definition.sourceId,
    definition.sourceTitle,
    definition.sourceAuthority,
    definition.sourceSection,
    definition.verifiedAt,
  ];
  return (
    sourceDetails.every((detail) => detail.trim().length > 0) &&
    !Number.isNaN(Date.parse(definition.verifiedAt))
  );
}

export function getChecklistRequirements(
  profile: BusinessProfile,
  documents: DocumentRecord[] = [],
): ChecklistRequirement[] {
  if (!profile.businessType) {
    return [];
  }

  const progress = readPreviewValue(PROGRESS_KEY, isProgressRecord, {});
  const definitions = [
    ...getApprovedRequirementDefinitions().filter((definition) =>
      definition.applicableBusinessTypes.includes(profile.businessType),
    ),
    ...demoRequirementDefinitions,
  ];

  return definitions.map((definition) => {
    const relatedDocuments = documents
      .filter(
        (document) =>
          document.purpose === "OWNER_EVIDENCE" &&
          document.relatedRequirementId === definition.id,
      )
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    const status = getEvidenceStatus(definition, relatedDocuments, progress);
    const latestReviewerNote =
      relatedDocuments[relatedDocuments.length - 1]?.reviewerNote ?? "";
    return { definition, status, reviewerNote: latestReviewerNote };
  });
}

function getEvidenceStatus(
  definition: RequirementDefinition,
  documents: DocumentRecord[],
  progress: Record<string, RequirementStatus>,
): RequirementStatus {
  const latestDocuments = new Map<string, DocumentRecord>();
  for (const [index, evidence] of definition.evidence.entries()) {
    const evidenceId = evidence.id ?? `${definition.id}-evidence-${index}`;
    const latest = [...documents]
      .reverse()
      .find((document) => document.relatedEvidenceId === evidenceId);
    if (latest) {
      latestDocuments.set(evidenceId, latest);
    }
  }

  const requiredEvidence = definition.evidence
    .map((evidence, index) => ({
      evidence,
      evidenceId: evidence.id ?? `${definition.id}-evidence-${index}`,
    }))
    .filter(({ evidence }) => evidence.required);
  const allRequiredEvidenceApproved =
    requiredEvidence.length > 0 &&
    requiredEvidence.every(
      ({ evidenceId }) =>
        latestDocuments.get(evidenceId)?.status === "APPROVED",
    );

  if (allRequiredEvidenceApproved) {
    return "COMPLETED";
  }

  if ([...latestDocuments.values()].some((document) => document.status === "PENDING_APPROVAL")) {
    return "UNDER_REVIEW";
  }
  if ([...latestDocuments.values()].some((document) => document.status === "UPLOADED")) {
    return "EVIDENCE_SUBMITTED";
  }
  if ([...latestDocuments.values()].some((document) => document.status === "LOCAL_DRAFT")) {
    return "IN_PROGRESS";
  }
  if ([...latestDocuments.values()].some((document) => document.status === "REJECTED")) {
    return "REJECTED";
  }
  if ([...latestDocuments.values()].some((document) => document.status === "APPROVED")) {
    return "IN_PROGRESS";
  }
  return progress[definition.id] ?? "NOT_STARTED";
}

export function updateChecklistProgress(
  requirementId: string,
  status: RequirementStatus,
  actorRole: "BUSINESS_OWNER" | "CONTENT_CURATOR" | "ADMINISTRATOR",
  completionConditionsSatisfied = false,
): void {
  if (
    !getApprovedRequirementDefinitions().some(
      (definition) => definition.id === requirementId,
    )
  ) {
    throw new Error("Progress can only be updated for an approved requirement.");
  }

  if (
    status === "COMPLETED" &&
    (actorRole !== "ADMINISTRATOR" || !completionConditionsSatisfied)
  ) {
    throw new Error(
      "A requirement can only be completed by an authorized reviewer after its completion conditions are satisfied.",
    );
  }
  if (status === "NOT_APPLICABLE" && actorRole !== "ADMINISTRATOR") {
    throw new Error(
      "Only an authorized reviewer can mark an approved requirement not applicable.",
    );
  }

  const progress = readPreviewValue(PROGRESS_KEY, isProgressRecord, {});
  writePreviewValue(PROGRESS_KEY, { ...progress, [requirementId]: status });
}
