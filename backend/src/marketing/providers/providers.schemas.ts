import { z } from "zod";

export const ProviderFilterSchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  businessType: z.enum(["Any", "Products", "Services"]).optional(),
});

export type ProviderFilterDto = z.infer<typeof ProviderFilterSchema>;
