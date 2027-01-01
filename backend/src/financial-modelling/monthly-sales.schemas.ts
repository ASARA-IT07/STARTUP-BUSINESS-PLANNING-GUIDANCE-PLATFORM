import { z } from "zod";
import { money } from "../prod-servs/items.schemas.js";
import { addMonths, monthOf } from "./months.js";

/** How far back sales can be recorded: 5 years. */
const MONTHS_BACK = 60;

/** Like "2027-01". Sales are what really happened, so never a future month. */
export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a month")
  .refine(
    (month) => month <= monthOf(new Date()),
    "You can only record months that have started",
  )
  .refine(
    (month) => month >= addMonths(monthOf(new Date()), -MONTHS_BACK),
    "Choose a month in the last 5 years",
  );

export const saveMonthlySaleSchema = z
  .object({
    unitsSold: z
      .int("Use a whole number")
      .min(0, "Units sold cannot be negative")
      .max(2_147_483_647),
    /** Costs on top of the cost price, such as advertising. */
    extraCosts: money,
  })
  .strict();

export type SaveMonthlySaleBody = z.infer<typeof saveMonthlySaleSchema>;
