import { z } from "zod";

// The same rules as the frontend's features/evidence/rules.ts.
const optionalDate = z.union([z.literal(""), z.iso.date("Use a real date.")]);

export const detailsSchema = z
  .object({
    ruleId: z.string().min(1, "Choose what this proves.").max(64),
    title: z.string().trim().min(1, "Enter a title.").max(120),
    description: z.string().max(500),
    category: z.enum(
      ["Certificate", "Licence", "Receipt", "Letter", "Photo", "Other"],
      "Choose a category.",
    ),
    referenceNo: z.string().max(60),
    issueDate: optionalDate,
    expiryDate: optionalDate.nullable(),
  })
  .refine((v) => !v.issueDate || !v.expiryDate || v.expiryDate >= v.issueDate, {
    path: ["expiryDate"],
    message: "Expiry date cannot be before the issue date.",
  });
export type EvidenceDetails = z.infer<typeof detailsSchema>;

export const returnSchema = z.object({
  comment: z.string().trim().min(1, "A comment is required.").max(1000),
});
