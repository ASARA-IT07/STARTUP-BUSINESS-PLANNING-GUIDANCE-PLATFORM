import { daysBetween } from "@/legal/lib/dates";
import type { Deadline } from "@/legal/types/deadline";

export type DeadlineState =
  "Done" | "Overdue" | "Due today" | "Upcoming" | "Later";

// Calculated from the date every time, never stored.
export function deadlineState(
  deadline: Deadline,
  today: string,
): DeadlineState {
  if (deadline.done) return "Done";
  const days = daysBetween(today, deadline.dueDate);
  if (days < 0) return "Overdue";
  if (days === 0) return "Due today";
  return days <= 30 ? "Upcoming" : "Later";
}

// Overdue, due today or within 30 days, soonest first.
export function needingAttention(deadlines: Deadline[], today: string) {
  return deadlines
    .filter((d) => !["Done", "Later"].includes(deadlineState(d, today)))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
