import { z } from "zod";
import type { BudgetBand, ServiceProvider } from "@/types/marketing";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_MARKETING_API_URL ?? "http://localhost:4000";

const localDemo = process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_MARKETING_LOCAL_DEMO === "1";
const marketingApi = localDemo ? "/api/marketing-local" : API_BASE_URL + "/api";

export const BudgetBandSchema = z.enum(["Low", "Medium", "High"]);

export const PlanPayloadSchema = z.object({
  founderId: z.string().trim().min(1).optional(),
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

export interface SavedPlan extends BackendPlanResponse {
  vision: string;
  mission: string;
  ageRange: string;
  location: string;
  incomeLevel: string;
  selectedProblems: string[];
  selectedPlatforms: string[];
  status: string;
  channels: Array<{
    channelKey: string;
    name: string;
    category: "organic" | "paid" | "retention" | "brand";
    description: string;
    allocatedAmount: number;
    sharePercent: number;
  }>;
  tasks: Array<{
    channelKey: string;
    weekIndex: number;
    dayIndex: number;
    title: string;
    description: string;
    budget: number;
    completed: boolean;
  }>;
}

export async function fetchLatestMarketingPlan(founderId: string): Promise<SavedPlan | null> {
  try {
    const response = await fetch(`${marketingApi}/plans${localDemo ? "" : "?founderId=" + encodeURIComponent(founderId)}`);
    if (!response.ok) return null;
    const plans = (await response.json()) as SavedPlan[];
    return plans[0] ?? null;
  } catch {
    return null;
  }
}

export async function saveMarketingWorkspace(
  planId: string,
  workspace: {
    channels: Array<{
      channelKey: string;
      name: string;
      category: "organic" | "paid" | "retention" | "brand";
      description: string;
      allocatedAmount: number;
      sharePercent: number;
      isRecommended: boolean;
    }>;
    tasks: Array<{
      channelKey: string;
      weekIndex: number;
      dayIndex: number;
      title: string;
      description: string;
      budget: number;
      completed: boolean;
    }>;
  }
): Promise<SavedPlan | null> {
  try {
    const response = await fetch(`${marketingApi}/plans/${planId}/workspace`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(workspace),
    });
    if (!response.ok) return null;
    return (await response.json()) as SavedPlan;
  } catch {
    return null;
  }
}

export async function createMarketingPlan(
  payload: z.infer<typeof PlanPayloadSchema> & { founderId?: string }
): Promise<BackendPlanResponse | null> {
  const parsed = PlanPayloadSchema.safeParse(payload);
  if (!parsed.success) return null;

  try {
    const res = await fetch(`${marketingApi}/plans`, {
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
    const res = await fetch(`${marketingApi}/plans/${planId}`, {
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

    const res = await fetch(`${marketingApi}/providers?${query.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as { providers: ServiceProvider[]; cached: boolean };
  } catch {
    return null;
  }
}
