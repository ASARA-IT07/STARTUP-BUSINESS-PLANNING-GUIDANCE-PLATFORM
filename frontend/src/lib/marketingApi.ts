import { z } from "zod";
import type { BudgetBand, ServiceProvider } from "@/types/marketing";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_MARKETING_API_URL ?? "http://localhost:4000";

export const BudgetBandSchema = z.enum(["Low", "Medium", "High"]);

export const PlanPayloadSchema = z.object({
  vision: z.string().trim().min(1),
  mission: z.string().trim().min(1),
  ageRange: z.string().trim().min(1),
  location: z.string().trim().min(1),
  incomeLevel: z.string().trim().min(1),
  selectedProblems: z.array(z.string()).min(1),
  selectedPlatforms: z.array(z.string()).min(1),
  monthlyBudget: z.number().int().min(10_000),
  budgetBand: BudgetBandSchema,
});

export function getValidatedBudgetBand(monthlyBudget: number): BudgetBand {
  const raw =
    monthlyBudget >= 100_000
      ? "High"
      : monthlyBudget >= 25_000
        ? "Medium"
        : "Low";
  return BudgetBandSchema.parse(raw);
}

export interface BackendPlanResponse {
  id: string;
  budgetBand: BudgetBand;
  monthlyBudget: number;
}

export async function createMarketingPlan(
  payload: z.infer<typeof PlanPayloadSchema>
): Promise<BackendPlanResponse | null> {
  const parsed = PlanPayloadSchema.safeParse(payload);
  if (!parsed.success) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/api/plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendPlanResponse;
  } catch {
    return null;
  }
}

export async function updateMarketingPlan(
  planId: string,
  payload: Partial<z.infer<typeof PlanPayloadSchema>>
): Promise<BackendPlanResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/plans/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendPlanResponse;
  } catch {
    return null;
  }
}

export async function fetchServiceProviders(params: {
  search?: string;
  category?: string;
  businessType?: string;
}): Promise<{ providers: ServiceProvider[]; cached: boolean } | null> {
  try {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.category && params.category !== "Any category") {
      query.set("category", params.category);
    }
    if (params.businessType && params.businessType !== "Any") {
      query.set("businessType", params.businessType);
    }

    const res = await fetch(`${API_BASE_URL}/api/providers?${query.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as { providers: ServiceProvider[]; cached: boolean };
  } catch {
    return null;
  }
}
