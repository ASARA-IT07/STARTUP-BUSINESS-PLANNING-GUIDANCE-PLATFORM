import { z } from "zod";
import { money } from "../prod-servs/items.schemas.js";

/** A regular monthly cost, such as rent. */
export const createExpenseSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a name, like Rent").max(100),
    monthlyAmount: money,
  })
  .strict();

// Send only what changed.
export const updateExpenseSchema = createExpenseSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Nothing to change");

export type CreateExpenseBody = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseBody = z.infer<typeof updateExpenseSchema>;
