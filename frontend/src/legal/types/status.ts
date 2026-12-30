// Checklist and action names are proposed (see progress.md) until checked.
export type ChecklistStatus =
  | "Not started"
  | "In progress"
  | "Evidence required"
  | "Completed"
  | "Not applicable";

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

export type Status = ChecklistStatus | ActionStatus | SourceVersionStatus;
export type Priority = "High" | "Medium" | "Low";
