import { z } from "zod";
import { ItemType } from "../generated/prisma/enums.js";

const name = z.string().trim().min(1, "Enter a category name").max(100);

export const createCategorySchema = z
  .object({ type: z.enum(ItemType), name })
  .strict();

// The type cannot change: items of that type may already use the category.
export const updateCategorySchema = z.object({ name }).strict();

/** ?type=PRODUCT or ?type=SERVICE. Without it, both are listed. */
export const typeFilterSchema = z.object({
  type: z.enum(ItemType).optional(),
});

export type CreateCategoryBody = z.infer<typeof createCategorySchema>;
export type UpdateCategoryBody = z.infer<typeof updateCategorySchema>;
export type TypeFilter = z.infer<typeof typeFilterSchema>;
