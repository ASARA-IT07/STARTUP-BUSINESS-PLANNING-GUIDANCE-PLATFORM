import { z } from "zod";
import { money } from "../prod-servs/items.schemas.js";

// The Pricing & Sales Assumptions form, for one product or service.
export const saveAssumptionSchema = z
  .object({
    /** Saved on the item itself, so the product page shows the same price. */
    sellingPrice: money,
    /** Units sold in the first month. */
    expectedMonthlySales: z
      .int("Use a whole number")
      .min(0, "Sales cannot be negative")
      .max(2_147_483_647),
    /** 5 means 5% more each month; a negative number means sales shrink. */
    monthlyGrowthPercent: z
      .number()
      .min(-100)
      .max(100, "Growth can be at most 100% a month")
      .multipleOf(0.01, "Use at most 2 decimal places"),
    projectionMonths: z.literal([12, 24, 36]),
  })
  .strict();

export type SaveAssumptionBody = z.infer<typeof saveAssumptionSchema>;
