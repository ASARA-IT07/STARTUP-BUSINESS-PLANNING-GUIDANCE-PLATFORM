import { z } from "zod";
import { ItemType } from "../generated/prisma/enums.js";

// The Add New Product and Add New Service forms. The largest numbers are the
// largest the database columns can hold.
export const money = z
  .number()
  .min(0, "An amount cannot be negative")
  .max(9_999_999_999.99)
  .multipleOf(0.01, "Use at most 2 decimal places");
const quantity = z
  .int("Use a whole number")
  .min(0, "A quantity cannot be negative")
  .max(2_147_483_647);

const fields = z.object({
  categoryId: z.uuid("Choose a category"),
  code: z.string().trim().min(1, "Enter an ID, like PD_001").max(50),
  name: z.string().trim().min(1, "Enter a name").max(150),
  /** Empty clears it. */
  description: z
    .string()
    .trim()
    .max(2000)
    .transform((value) => (value === "" ? null : value))
    .optional(),
  sellingPrice: money,
  costPrice: money,
  // No defaults here: an edit that leaves these out must not reset them to 0.
  // A new item without them gets the database's default, 0.
  stockQuantity: quantity.optional(),
  lowStockLevel: quantity.optional(),
  unit: z.string().trim().min(1, "Choose a unit").max(50),
});

export const createItemSchema = fields
  .extend({ type: z.enum(ItemType) })
  .strict();

// Send only what changed. A product cannot become a service, or the reverse.
export const updateItemSchema = fields
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, "Nothing to change");

export type CreateItemBody = z.infer<typeof createItemSchema>;
export type UpdateItemBody = z.infer<typeof updateItemSchema>;
