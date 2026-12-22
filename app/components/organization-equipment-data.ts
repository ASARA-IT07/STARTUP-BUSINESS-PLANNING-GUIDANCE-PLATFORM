export type EquipmentPriority = "Urgent" | "Medium" | "Low";
export type EquipmentStatus = "Missing" | "Owned";
export type EquipmentCategory =
  | "Sales"
  | "Operations"
  | "Marketing"
  | "Finance";

export type EquipmentItem = {
  id: number;
  name: string;
  category: EquipmentCategory;
  priority: EquipmentPriority;
  status: EquipmentStatus;
  quantity: number;
  unitCost: number;
  notes: string;
};

// These arrays are frontend suggested setup/catalog values. They are not
// authoritative database defaults and are created only through user actions.
export const suggestedSetupEquipment = [
  {
    name: "POS tablet",
    category: "Sales",
    priority: "Urgent",
    status: "Missing",
    quantity: 1,
    unitCost: 60000,
    notes: "",
  },
  {
    name: "Display shelves",
    category: "Sales",
    priority: "Medium",
    status: "Missing",
    quantity: 1,
    unitCost: 45000,
    notes: "",
  },
  {
    name: "Packing table",
    category: "Operations",
    priority: "Low",
    status: "Missing",
    quantity: 1,
    unitCost: 25000,
    notes: "",
  },
  {
    name: "Laptop",
    category: "Operations",
    priority: "Medium",
    status: "Owned",
    quantity: 1,
    unitCost: 150000,
    notes: "",
  },
  {
    name: "Barcode scanner",
    category: "Sales",
    priority: "Low",
    status: "Owned",
    quantity: 1,
    unitCost: 18000,
    notes: "",
  },
  {
    name: "Receipt printer",
    category: "Sales",
    priority: "Medium",
    status: "Owned",
    quantity: 1,
    unitCost: 32000,
    notes: "",
  },
  {
    name: "Shop signage",
    category: "Marketing",
    priority: "Low",
    status: "Owned",
    quantity: 1,
    unitCost: 20000,
    notes: "",
  },
] as const;

export const suggestedEquipment = [
  { name: "Cash drawer", category: "Sales" },
  { name: "Security camera", category: "Operations" },
  { name: "Shopping bags", category: "Sales" },
] as const;

export function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
