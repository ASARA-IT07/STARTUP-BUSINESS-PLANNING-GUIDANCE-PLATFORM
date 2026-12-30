import { z } from "zod";

// The same rules as the frontend's features/curator/rules.ts.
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
] as const;

const required = (label: string) =>
  z.string().trim().min(1, `Enter ${label}.`).max(200);

export const requirementSchema = z
  .object({
    title: required("a title"),
    category: required("a category"),
    explanation: z
      .string()
      .trim()
      .min(1, "Explain it in plain words.")
      .max(500),
    applicabilityRule: z.object({
      allOf: z
        .array(z.object({ fact: z.enum(FACTS), equals: required("a value") }))
        .max(20),
    }),
    evidenceRules: z
      .array(
        z.object({
          id: z.string().max(64).optional(),
          description: required("what evidence is needed"),
          required: z.boolean(),
        }),
      )
      .max(20),
    dateRule: z
      .object({
        daysAfter: z.number().int().min(1).max(9999),
        anchorFact: z.enum(["registeredOn"]),
        provisionId: z.string().max(64),
      })
      .nullable(),
    provisionIds: z
      .array(z.uuid())
      .min(1, "Cite at least one provision.")
      .max(50),
  })
  .refine(
    (v) => !v.dateRule || v.provisionIds.includes(v.dateRule.provisionId),
    {
      path: ["dateRule", "provisionId"],
      message: "Choose one of the cited provisions for the date.",
    },
  );
export type RequirementInput = z.infer<typeof requirementSchema>;
