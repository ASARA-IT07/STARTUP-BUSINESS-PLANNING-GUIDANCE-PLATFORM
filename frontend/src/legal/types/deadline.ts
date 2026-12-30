import type { BusinessOwned, Citation } from "@/legal/types/common";

// What the owner can set on a deadline of their own.
export interface InternalDeadlineDetails {
  title: string;
  dueDate: string;
  requirementId: string | null;
  actionId: string | null;
}

// A deadline's state (overdue, upcoming...) is calculated, never stored.
export interface Deadline extends BusinessOwned, InternalDeadlineDetails {
  type: "statutory" | "internal";
  // Set when the deadline is the expiry date of this evidence.
  evidenceId: string | null;
  citation: Citation | null;
  done: boolean;
}

export type ReminderTarget = "deadline" | "action" | "requirement";

export interface NewReminder {
  targetType: ReminderTarget;
  targetId: string;
  remindAt: string;
}

export interface Reminder extends BusinessOwned, NewReminder {
  userId: string;
  status: "pending" | "shown";
}
