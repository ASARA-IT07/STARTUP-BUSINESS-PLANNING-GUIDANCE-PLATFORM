export type DeadlineKind =
  | "VERIFIED_STATUTORY"
  | "INTERNAL_PREPARATION"
  | "DOCUMENT_REVIEW";

export type DeadlineStatus =
  | "UPCOMING"
  | "OVERDUE"
  | "COMPLETED"
  | "NO_DATE";

export type DeadlineRecord = {
  id: string;
  businessId?: string;
  title: string;
  description: string;
  kind: DeadlineKind;
  date: string | null;
  status: DeadlineStatus;
  requirementId: string | null;
  actionId?: string | null;
  sourceId: string | null;
  sourceTitle: string | null;
  sourceSection: string | null;
  verifiedAt: string | null;
  isDemonstration?: boolean;
};
