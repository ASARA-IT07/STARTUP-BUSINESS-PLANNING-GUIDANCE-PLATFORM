// Checklist and action names are proposed (see progress.md) until checked.
export type ChecklistStatus =
  | "Not started"
  | "In progress"
  | "Evidence required"
  | "Under review"
  | "Needs attention"
  | "Completed"
  | "Not applicable";

export type EvidenceStatus =
  "Draft" | "Submitted" | "Under review" | "Accepted" | "Returned" | "Replaced";

export type ActionStatus = "To do" | "In progress" | "Completed" | "Cancelled";

export type SourceVersionStatus =
  | "Draft"
  | "Submitted"
  | "In review"
  | "Approved"
  | "Returned"
  | "Published"
  | "Superseded"
  | "Archived";

export type Status =
  ChecklistStatus | EvidenceStatus | ActionStatus | SourceVersionStatus;
export type Priority = "High" | "Medium" | "Low";
