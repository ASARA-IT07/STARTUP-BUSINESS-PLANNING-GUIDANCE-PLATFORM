// D4: agreed in principle, field names to be confirmed with a sample JSON.
// Owned by the Business Profile module. Legal only reads it and never edits or saves it.

// PLACEHOLDER values until the sample JSON gives the real fixed list.
export const BUSINESS_TYPES = ["Food retail", "Services", "Other"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

// null means the owner has not answered, which gives "Applicability unknown".
export interface Classification {
  sells: "products" | "services" | "both" | null;
  revenueModel: string | null;
  employeeCount: number | null;
  handlesFood: boolean | null;
  handlesAlcohol: boolean | null;
  importsExports: boolean | null;
  handlesCustomerData: boolean | null;
}

export interface BusinessSummary {
  businessId: string;
  name: string;
  // null: the owner has not answered the question this comes from.
  type: BusinessType | null;
  location: string | null;
  stage: string | null;
  classification: Classification;
}
