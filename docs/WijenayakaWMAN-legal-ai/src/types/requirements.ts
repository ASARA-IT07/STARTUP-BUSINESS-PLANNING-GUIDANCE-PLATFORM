export type RequirementStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "EVIDENCE_SUBMITTED"
  | "UNDER_REVIEW"
  | "COMPLETED"
  | "REJECTED"
  | "NOT_APPLICABLE";

export type RequirementDefinitionStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "DEMONSTRATION";

export type RequirementEvidence = {
  id?: string;
  description: string;
  required: boolean;
};

export type RequirementDefinition = {
  id: string;
  title: string;
  simpleExplanation: string;
  whyItApplies: string;
  ownerActions: string[];
  evidence: RequirementEvidence[];
  category: string;
  status: RequirementDefinitionStatus;
  sourceId: string;
  sourceTitle: string;
  sourceAuthority: string;
  sourceSection: string;
  verifiedAt: string;
  applicableBusinessTypes: string[];
  requiresReview: boolean;
  isDemonstration?: boolean;
};

export type ChecklistRequirement = {
  definition: RequirementDefinition;
  status: RequirementStatus;
  reviewerNote: string;
};
