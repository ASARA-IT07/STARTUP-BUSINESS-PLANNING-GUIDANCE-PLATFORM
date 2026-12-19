import { z } from "zod";
import {
  EVIDENCE_FILE_TYPES,
  EVIDENCE_MAX_BYTES,
  type Evidence,
} from "@/types/evidence";
import type { EvidenceRule } from "@/types/requirement";

// Shared by the forms and the mock service. The real backend must repeat them.
export function fileError(file: { name: string; size: number }): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const type = extension === "jpeg" ? "jpg" : extension;
  if (!file.name.includes(".") || !EVIDENCE_FILE_TYPES.some((t) => t === type))
    return "Use a PDF, JPG, PNG or DOCX file.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > EVIDENCE_MAX_BYTES) return "The file is larger than 10 MB.";
  return null;
}

export const detailsSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a title.").max(120),
    ruleId: z.string().min(1, "Choose what this proves."),
    description: z.string().max(500),
    category: z.string().min(1, "Choose a category."),
    referenceNo: z.string().max(60),
    issueDate: z.string(),
    expiryDate: z.string(),
  })
  .refine((v) => !v.issueDate || !v.expiryDate || v.expiryDate >= v.issueDate, {
    path: ["expiryDate"],
    message: "Expiry date cannot be before the issue date.",
  });

export type DetailsForm = z.infer<typeof detailsSchema>;

export const canChange = ({ status }: Evidence) =>
  status === "Draft" || status === "Returned";
export const canDelete = (evidence: Evidence) =>
  canChange(evidence) && evidence.versions.every((v) => !v.submittedAt);
export const latestVersion = ({ versions }: Evidence) =>
  versions[versions.length - 1];

// Required rules that no accepted piece of evidence covers yet.
export const uncovered = (
  rules: EvidenceRule[],
  evidence: Evidence[],
  counts: (e: Evidence) => boolean = (e) => e.status === "Accepted",
) =>
  rules.filter(
    (rule) =>
      rule.required && !evidence.some((e) => e.ruleId === rule.id && counts(e)),
  );
