import type { BusinessOwned } from "@/legal/types/common";
import type { ActionStatus, Priority } from "@/legal/types/status";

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
  origin: "gap" | "deadline" | "manual";
  evidenceId: string | null;
  status: ActionStatus;
  completedAt: string | null;
}
