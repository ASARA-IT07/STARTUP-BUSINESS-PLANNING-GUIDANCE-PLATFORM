import type { BusinessOwned } from "@/types/common";
import type { ActionStatus, Priority } from "@/types/status";

// What the owner can set.
export interface ActionDetails {
  title: string;
  description: string;
  priority: Priority;
  startDate: string | null;
  dueDate: string | null;
  requirementId: string | null;
  notes: string;
}

export interface LegalAction extends BusinessOwned, ActionDetails {
  origin: "gap" | "returned_evidence" | "deadline" | "manual";
  evidenceId: string | null;
  status: ActionStatus;
  completedAt: string | null;
}
