import {
  isRecord,
  readPreviewValue,
  writePreviewValue,
} from "@/services/mock/browser-store";
import { getProfileCompletion } from "@/services/validation/business-profile";
import { listPreviewDeadlines } from "@/services/mock/deadline-service";
import type { BusinessProfile } from "@/types/business";
import type { ActionPlanItem, ActionStatus } from "@/types/action-plan";
import type { ChecklistRequirement } from "@/types/requirements";

const ACTION_STATUSES_KEY = "action-statuses";

function isActionStatusRecord(value: unknown): value is Record<string, ActionStatus> {
  return (
    isRecord(value) &&
    Object.values(value).every((status) =>
      ["NOT_STARTED", "IN_PROGRESS", "DONE"].includes(String(status)),
    )
  );
}

export function buildActionPlan(
  profile: BusinessProfile,
  requirements: ChecklistRequirement[],
): ActionPlanItem[] {
  const statuses = readPreviewValue(ACTION_STATUSES_KEY, isActionStatusRecord, {});
  const deadlines = listPreviewDeadlines().filter(
    (deadline) =>
      !deadline.businessId ||
      !profile.businessId ||
      deadline.businessId === profile.businessId,
  );
  const actions: ActionPlanItem[] = [];

  if (getProfileCompletion(profile) < 100) {
    actions.push({
      id: "complete-business-profile",
      title: "Complete your Business Profile",
      explanation:
        "Complete your Business Profile to organize relevant preparation steps.",
      steps: [
        "Review the business details you have entered.",
        "Fill in any required fields.",
        "Save the profile on this device.",
      ],
      preparation: ["Business structure", "Business activities", "Location"],
      requirementId: null,
      priority: "NORMAL",
      status: statuses["complete-business-profile"] ?? "NOT_STARTED",
      targetDate: null,
      targetDateKind: null,
      href: "/legal/business-profile",
      source: "PROFILE",
    });
  }

  for (const requirement of requirements) {
    if (
      requirement.status === "COMPLETED" ||
      requirement.status === "NOT_APPLICABLE"
    ) {
      continue;
    }

    const hasSubmittedEvidence = [
      "EVIDENCE_SUBMITTED",
      "UNDER_REVIEW",
      "COMPLETED",
    ].includes(requirement.status);
    const hasDraftEvidence = requirement.status === "IN_PROGRESS";
    const isRejected = requirement.status === "REJECTED";
    const id = `requirement-${requirement.definition.id}`;
    const deadline = deadlines.find(
      (item) => item.requirementId === requirement.definition.id,
    );
    const isOverdue =
      deadline?.date !== null &&
      deadline?.date !== undefined &&
      deadline.status === "OVERDUE";

    actions.push({
      id,
      title: isRejected
        ? `Review returned evidence: ${requirement.definition.title}`
        : hasSubmittedEvidence
          ? `Check review status: ${requirement.definition.title}`
          : hasDraftEvidence
            ? `Finish preparing evidence: ${requirement.definition.title}`
            : `Review: ${requirement.definition.title}`,
      explanation: requirement.definition.isDemonstration
        ? `${requirement.definition.simpleExplanation} Sample workflow only; not a legal requirement.`
        : requirement.definition.simpleExplanation,
      steps: requirement.definition.ownerActions,
      preparation: requirement.definition.evidence.map(
        (evidence) => evidence.description,
      ),
      requirementId: requirement.definition.id,
      priority: isRejected || isOverdue ? "HIGH" : "NORMAL",
      status:
        statuses[id] ??
        (hasSubmittedEvidence || hasDraftEvidence || isRejected
          ? "IN_PROGRESS"
          : "NOT_STARTED"),
      targetDate: deadline?.date ?? null,
      targetDateKind: deadline ? "INTERNAL" : null,
      targetDateIsDemonstration: deadline?.isDemonstration ?? false,
      href: `/legal/checklist?requirement=${encodeURIComponent(requirement.definition.id)}`,
      source: isRejected ? "DOCUMENT_REVIEW" : "REQUIREMENT",
    });
  }

  return actions.sort(
    (left, right) =>
      Number(right.priority === "HIGH") - Number(left.priority === "HIGH"),
  );
}

export function updateActionStatus(
  actionId: string,
  status: ActionStatus,
): void {
  const statuses = readPreviewValue(ACTION_STATUSES_KEY, isActionStatusRecord, {});
  writePreviewValue(ACTION_STATUSES_KEY, { ...statuses, [actionId]: status });
}

