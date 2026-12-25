import { z } from "zod";

const words = (what: string) =>
  z.string().trim().min(1, `${what} is required.`).max(1000);

export const returnSchema = z.object({ comment: words("A comment") });
export const archiveSchema = z.object({ reason: words("A reason") });
export const publishSchema = z.object({
  effectiveFrom: z.iso.date("Give the effective-from date."),
  previous: z.enum(["Superseded", "Archived"]),
});
export type PublishChoice = z.infer<typeof publishSchema>;
