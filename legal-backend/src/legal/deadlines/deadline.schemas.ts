import { z } from "zod";

// The same rules as the frontend's features/deadlines/rules.ts. There is no
// field for a statutory date: those come from date rules only.
const link = z.union([z.literal(""), z.guid()]).nullable();

export const deadlineSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(120),
  dueDate: z.iso.date("Choose a date."),
  requirementId: link,
  actionId: link,
});
export type DeadlineDetails = z.infer<typeof deadlineSchema>;

export const doneSchema = z.object({ done: z.boolean() });
export type Done = z.infer<typeof doneSchema>;

export const reminderSchema = z.object({
  targetType: z.enum(["deadline", "action", "requirement"]),
  targetId: z.guid(),
  remindAt: z.iso.date("Choose a date."),
});
export type NewReminder = z.infer<typeof reminderSchema>;
