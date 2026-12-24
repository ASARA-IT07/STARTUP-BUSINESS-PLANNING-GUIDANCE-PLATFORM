import type { RequirementStatus } from "@/types/requirements";

export type ActionStatus = "NOT_STARTED" | "IN_PROGRESS" | "DONE";
export type ActionPriority = "NORMAL" | "HIGH";
export type ActionSource = "PROFILE" | "REQUIREMENT" | "DOCUMENT_REVIEW";

export type ActionPlanItem = {
  id: string;
  title: string;
  explanation: string;
  steps: string[];
  preparation: string[];
  requirementId: string | null;
  priority: ActionPriority;
  status: ActionStatus;
  targetDate: string | null;
  targetDateKind: "INTERNAL" | "VERIFIED_STATUTORY" | null;
  targetDateIsDemonstration?: boolean;
  href: string;
  source: ActionSource;
};

export type RequirementProgress = {
  requirementId: string;
  status: RequirementStatus;
};
