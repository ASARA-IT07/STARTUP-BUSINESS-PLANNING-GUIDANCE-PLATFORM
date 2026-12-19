import { z } from "zod";

// The same rules as the frontend's features/action-plan/plan.ts.
const optionalDate = z
  .union([z.literal(""), z.iso.date("Use a real date.")])
  .nullable();

export const actionSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a title.").max(120),
    description: z.string().max(500),
    priority: z.enum(["High", "Medium", "Low"]),
    startDate: optionalDate,
    dueDate: optionalDate,
    requirementId: z.union([z.literal(""), z.guid()]).nullable(),
    notes: z.string().max(500),
  })
  .refine((v) => !v.startDate || !v.dueDate || v.dueDate >= v.startDate, {
    path: ["dueDate"],
    message: "Due date cannot be before the start date.",
  });
export type ActionDetails = z.infer<typeof actionSchema>;

export const createActionSchema = z.object({
  details: actionSchema,
  source: z
    .object({
      origin: z.enum(["gap", "returned_evidence", "deadline", "manual"]),
      evidenceId: z.guid().nullable(),
    })
    .optional(),
});
export type NewAction = z.infer<typeof createActionSchema>;

export const statusSchema = z.object({
  status: z.enum(["To do", "In progress", "Completed", "Cancelled"]),
});
export type StatusChange = z.infer<typeof statusSchema>;
