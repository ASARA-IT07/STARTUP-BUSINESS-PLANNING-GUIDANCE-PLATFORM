import { z } from "zod";

// The same rules as the frontend's features/curator/rules.ts. The business type
// values are placeholders until the D4 sample JSON.
export const BUSINESS_TYPES = ["Food retail", "Services", "Other"] as const;

export const templateSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200),
  sourceId: z.uuid("Choose a source."),
  businessTypes: z
    .array(z.enum(BUSINESS_TYPES))
    .min(1, "Choose a business type."),
  requirementIds: z.array(z.uuid()).max(50),
});
export type TemplateDetails = z.infer<typeof templateSchema>;

export const businessTypeSchema = z.enum(
  BUSINESS_TYPES,
  "Give a business type.",
);
