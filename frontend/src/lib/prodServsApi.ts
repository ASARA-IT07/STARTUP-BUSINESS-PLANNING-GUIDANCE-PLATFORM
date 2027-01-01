// Talks to the Products & Services routes of the backend (backend/src/prod-servs).
import { BackendApiError, backendRequest } from "@/lib/backend-api";
import { getAccessToken } from "@/lib/onboarding/session";

export type ItemType = "PRODUCT" | "SERVICE";

export type Category = {
  id: string;
  type: ItemType;
  name: string;
};

export type NewItem = {
  type: ItemType;
  categoryId: string;
  code: string;
  name: string;
  description: string;
  sellingPrice: number;
  costPrice: number;
  stockQuantity: number;
  lowStockLevel: number;
  unit: string;
};

// The backend works out the profit and the status.
export type Item = Omit<NewItem, "categoryId" | "description"> & {
  id: string;
  description: string | null;
  category: { id: string; name: string };
  profitPerUnit: number;
  status: "Active" | "Low Stock" | "Out of Stock";
};

export const listItems = (type: ItemType) =>
  backendRequest<Item[]>(`/items?type=${type}`);

export const getItem = (id: string) => backendRequest<Item>(`/items/${id}`);

/** Send only the fields that changed. The type and the ID stay the same. */
export const updateItem = (id: string, changes: Partial<Omit<NewItem, "type" | "code">>) =>
  backendRequest<Item>(`/items/${id}`, { method: "PATCH", body: JSON.stringify(changes) });

/** Also deletes the item's sales assumptions and monthly sales. */
export const deleteItem = (id: string) =>
  backendRequest<void>(`/items/${id}`, { method: "DELETE" });

export const createItem = (item: NewItem) =>
  backendRequest<Item>("/items", { method: "POST", body: JSON.stringify(item) });

export const listCategories = (type: ItemType) =>
  backendRequest<Category[]>(`/categories?type=${type}`);

export const createCategory = (type: ItemType, name: string) =>
  backendRequest<Category>("/categories", {
    method: "POST",
    body: JSON.stringify({ type, name }),
  });

/** The next free ID: PD_001, PD_002... for products and SV_001... for services. */
export function nextCode(type: ItemType, items: Item[]): string {
  const prefix = type === "PRODUCT" ? "PD_" : "SV_";
  const numbers = items
    .filter((item) => item.code.startsWith(prefix))
    .map((item) => Number(item.code.slice(prefix.length)) || 0);
  return prefix + String(Math.max(0, ...numbers) + 1).padStart(3, "0");
}

/** True when a request failed because nobody is signed in, or the sign-in ran out. */
export const needsLogin = (error: unknown) =>
  !getAccessToken() || (error instanceof BackendApiError && error.status === 401);

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";

export const formatLkr = (amount: number) => `LKR ${amount.toLocaleString("en-US")}`;
