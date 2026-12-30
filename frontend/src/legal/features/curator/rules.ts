import { z } from "zod";
import type {
  LegalSource,
  Provision,
  SourceVersion,
} from "@/legal/types/source";

export const SOURCE_TYPES: LegalSource["type"][] = [
  "Act",
  "Regulation",
  "Rule",
  "Gazette",
  "Circular",
  "Guidance",
];
// Field names to be confirmed with the teammate's sample JSON (D4).
// Yes/no facts are tested with "yes" or "no".
export const FACTS = [
  "businessType",
  "location",
  "stage",
  "sells",
  "revenueModel",
  "employeeCount",
  "handlesFood",
  "handlesAlcohol",
  "importsExports",
  "handlesCustomerData",
];
export const ANCHOR_FACTS = ["registeredOn"];

export const canEdit = (status: string) =>
  status === "Draft" || status === "Returned";
// A version that is still on its way to being published.
export const isOpenVersion = ({ status }: SourceVersion) =>
  ["Draft", "Submitted", "In review", "Approved", "Returned"].includes(status);

export function officialFileError(name: string) {
  return name.toLowerCase().endsWith(".pdf") ? null : "Upload a PDF file.";
}
export function templateFileError(name: string) {
  return /\.(pdf|docx|txt)$/i.test(name)
    ? null
    : "Use a PDF, DOCX or TXT file.";
}

const required = (label: string) =>
  z.string().trim().min(1, `Enter ${label}.`).max(200);

export const sourceSchema = z
  .object({
    title: required("a title"),
    type: z.enum([
      "Act",
      "Regulation",
      "Rule",
      "Gazette",
      "Circular",
      "Guidance",
    ]),
    authority: required("the issuing authority"),
    officialRef: required("the official reference"),
    officialUrl: z.union([z.literal(""), z.url("Enter a full web address.")]),
    enactmentDate: z.string(),
    effectiveDate: z.iso.date("Choose the effective date."),
    category: required("a category"),
  })
  .refine((v) => !v.enactmentDate || v.effectiveDate >= v.enactmentDate, {
    path: ["effectiveDate"],
    message: "Effective date cannot be before the enactment date.",
  });
export type SourceForm = z.infer<typeof sourceSchema>;

export const requirementSchema = z
  .object({
    title: required("a title"),
    category: required("a category"),
    explanation: z
      .string()
      .trim()
      .min(1, "Explain it in plain words.")
      .max(500),
    conditions: z.array(
      z.object({ fact: z.string().min(1), equals: required("a value") }),
    ),
    evidence: z.array(
      z.object({
        ruleId: z.string().optional(),
        description: required("what evidence is needed"),
        required: z.boolean(),
      }),
    ),
    hasDate: z.boolean(),
    daysAfter: z.string(),
    anchorFact: z.string(),
    dateProvisionId: z.string(),
    provisionIds: z.array(z.string()).min(1, "Cite at least one provision."),
  })
  .refine((v) => !v.hasDate || /^[1-9]\d{0,3}$/.test(v.daysAfter), {
    path: ["daysAfter"],
    message: "Enter a number of days, 1 or more.",
  })
  .refine((v) => !v.hasDate || v.provisionIds.includes(v.dateProvisionId), {
    path: ["dateProvisionId"],
    message: "Choose one of the cited provisions for the date.",
  });
export type RequirementForm = z.infer<typeof requirementSchema>;

export const templateSchema = z.object({
  title: required("a title"),
  sourceId: z.string().min(1, "Choose a source."),
  businessTypes: z.array(z.string()).min(1, "Choose a business type."),
  requirementIds: z.array(z.string()),
});
export type TemplateForm = z.infer<typeof templateSchema>;

// What stops a structure being saved, or null.
export function structureError(provisions: Provision[]) {
  const parts = new Set(
    provisions.filter((p) => p.kind === "part").map((p) => p.id),
  );
  for (const p of provisions) {
    if (!p.number.trim() || !p.heading.trim())
      return "Every part and section needs a number and a heading.";
    if (p.parentId && !parts.has(p.parentId))
      return "A section points to a missing part.";
  }
  const sections = provisions.filter((p) => p.kind === "section");
  if (new Set(sections.map((p) => p.number.trim())).size !== sections.length)
    return "Two sections have the same number.";
  return null;
}
