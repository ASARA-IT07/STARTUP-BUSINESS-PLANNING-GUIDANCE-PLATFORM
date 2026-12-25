import { z } from "zod";

// The same rules as the frontend's features/curator/rules.ts, with length
// limits and web addresses restricted to http and https.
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
    officialUrl: z.union([
      z.literal(""),
      z.url({ protocol: /^https?$/, error: "Enter a full web address." }),
    ]),
    // May be left empty.
    enactmentDate: z.union([z.literal(""), z.iso.date("Use a real date.")]),
    effectiveDate: z.iso.date("Choose the effective date."),
    category: required("a category"),
  })
  .refine((v) => !v.enactmentDate || v.effectiveDate >= v.enactmentDate, {
    path: ["effectiveDate"],
    message: "Effective date cannot be before the enactment date.",
  });
export type SourceDetails = z.infer<typeof sourceSchema>;

export const provisionsSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(64),
      parentId: z.string().max(64).nullable(),
      kind: z.enum(["part", "section"]),
      number: z.string().trim().max(20),
      heading: z.string().trim().max(200),
      text: z.string().max(20000),
    }),
  )
  .max(500);
export type ProvisionInput = z.infer<typeof provisionsSchema>[number];

// What stops a structure being saved or submitted, or null.
export function structureError(provisions: ProvisionInput[]) {
  if (new Set(provisions.map((p) => p.id)).size !== provisions.length)
    return "Two entries have the same id.";
  const parts = new Set(
    provisions.filter((p) => p.kind === "part").map((p) => p.id),
  );
  for (const p of provisions) {
    if (!p.number.trim() || !p.heading.trim())
      return "Every part and section needs a number and a heading.";
    if (p.kind === "part" && p.parentId)
      return "A part cannot sit inside another part.";
    if (p.parentId && !parts.has(p.parentId))
      return "A section points to a missing part.";
  }
  const sections = provisions.filter((p) => p.kind === "section");
  if (new Set(sections.map((p) => p.number.trim())).size !== sections.length)
    return "Two sections have the same number.";
  return null;
}
