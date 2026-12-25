import { z } from "zod";
import type { Reminder } from "@/legal/types/deadline";

export const deadlineSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(120),
  dueDate: z.iso.date("Choose a date."),
  requirementId: z.string(),
  actionId: z.string(),
});

export type DeadlineForm = z.infer<typeof deadlineSchema>;

export const reminderDue = {
  valid: (remindAt: string, today: string) =>
    z.iso.date().safeParse(remindAt).success && remindAt >= today,
  // Waiting to be read, and its date has arrived.
  now: (reminder: Reminder, today: string) =>
    reminder.status === "pending" && reminder.remindAt <= today,
};

// The days of a month (month is YYYY-MM), padded so that weeks start on Monday.
export function monthDays(month: string): (string | null)[] {
  const first = new Date(`${month}-01T00:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7;
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from(
      { length: count },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
}

export function addMonths(month: string, by: number) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
}
