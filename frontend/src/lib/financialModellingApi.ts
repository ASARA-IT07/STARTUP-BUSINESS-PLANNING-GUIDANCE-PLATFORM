// Talks to the Financial Modelling routes of the backend (backend/src/financial-modelling).
import { backendRequest } from "@/lib/backend-api";
import type { Item } from "@/lib/prodServsApi";

export type SalesNumbers = {
  sellingPrice: number;
  expectedMonthlySales: number;
  monthlyGrowthPercent: number;
  projectionMonths: number; // 12, 24 or 36
};

export type SalesAssumption = SalesNumbers & {
  item: Pick<Item, "id" | "type" | "code" | "name">;
};

export type ItemMonth = {
  month: string; // like "2027-01"
  kind: "actual" | "forecast";
  unitsSold: number;
  sellingPrice: number;
  costPrice: number;
  extraCosts: number;
  revenue: number;
  expenses: number;
  profit: number; // negative means a loss
};

export type ItemProjection = {
  hasForecast: boolean; // false until the Pricing page is saved for the item
  months: ItemMonth[];
};

export const listAssumptions = () =>
  backendRequest<SalesAssumption[]>("/sales-assumptions");

export const saveAssumption = (itemId: string, numbers: SalesNumbers) =>
  backendRequest<SalesAssumption>(`/sales-assumptions/${itemId}`, {
    method: "PUT",
    body: JSON.stringify(numbers),
  });

export const getProjection = (itemId: string) =>
  backendRequest<ItemProjection>(`/sales-projections/${itemId}`);

export const saveMonth = (
  itemId: string,
  month: string,
  sale: { unitsSold: number; extraCosts: number },
) =>
  backendRequest<void>(`/monthly-sales/${itemId}/${month}`, {
    method: "PUT",
    body: JSON.stringify(sale),
  });

export const deleteMonth = (itemId: string, month: string) =>
  backendRequest<void>(`/monthly-sales/${itemId}/${month}`, { method: "DELETE" });

// A regular monthly cost of the whole business, such as rent
export type Expense = { id: string; name: string; monthlyAmount: number };

export const listExpenses = () => backendRequest<Expense[]>("/expenses");

export const createExpense = (expense: Omit<Expense, "id">) =>
  backendRequest<Expense>("/expenses", { method: "POST", body: JSON.stringify(expense) });

export const updateExpense = (id: string, expense: Omit<Expense, "id">) =>
  backendRequest<Expense>(`/expenses/${id}`, { method: "PATCH", body: JSON.stringify(expense) });

export const deleteExpense = (id: string) =>
  backendRequest<void>(`/expenses/${id}`, { method: "DELETE" });

// The whole business in one month: every item's sales, and every expense
export type BusinessMonth = { month: number; revenue: number; expenses: number; profit: number };

/** Empty until at least one item has saved pricing. */
export const getBusinessProjection = () => backendRequest<BusinessMonth[]>("/sales-projections");

/** This month in Sri Lanka, like "2027-01". */
export const currentMonth = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }).slice(0, 7);

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7);
}

/** "2027-01" becomes "Jan 2027". */
export const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

/** Revenue of the first 12 months, with sales growing each month. */
export function yearRevenue(numbers: SalesNumbers): number {
  let total = 0;
  for (let month = 0; month < 12; month++) {
    const growth = (1 + numbers.monthlyGrowthPercent / 100) ** month;
    total += Math.round(numbers.expectedMonthlySales * growth) * numbers.sellingPrice;
  }
  return total;
}
