import { z } from "zod";

export const questionSchema = z.object({
  conversationId: z.guid().nullable(),
  question: z
    .string()
    .trim()
    .min(1, "Type a question first.")
    .max(1000, "Keep it under 1000 characters."),
  requirementId: z.guid().nullable(),
  // The hour on the user's clock, so a greeting fits their time of day.
  localHour: z.number().int().min(0).max(23).optional(),
});
export type Question = z.infer<typeof questionSchema>;

export const titleSchema = z.object({
  title: z.string().trim().min(1, "Use a title of 1 to 80 characters.").max(80),
});
export type Title = z.infer<typeof titleSchema>;

export const archivedSchema = z.object({ archived: z.boolean() });
export type Archived = z.infer<typeof archivedSchema>;

export const feedbackSchema = z
  .object({
    rating: z.enum(["helpful", "not_helpful"]).nullable().optional(),
    issueType: z.string().min(1).max(60).nullable().optional(),
    comment: z.string().max(1000),
  })
  .refine((v) => !v.issueType || v.comment.trim(), {
    path: ["comment"],
    message: "Describe the problem.",
  });
export type FeedbackInput = z.infer<typeof feedbackSchema>;
