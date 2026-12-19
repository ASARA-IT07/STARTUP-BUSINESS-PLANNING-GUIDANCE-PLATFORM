// D4: what Legal reads about a business. Owned by the Business Profile module;
// Legal never edits or saves it. Same shapes as the frontend's
// types/business.ts. Field names are to be confirmed with a sample JSON.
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
  type: "Food retail" | "Services" | "Other";
  location: string;
  stage: string;
  // The day statutory deadlines count from. Optional: without it there are
  // none. Still to be agreed with the Business Profile owner (D4).
  registeredOn?: string | null;
  classification: Classification;
}

export abstract class BusinessContext {
  // Only for a Compliance Reviewer's list: the name of a business that has
  // submitted evidence. To be agreed with the Business Profile owner (D4).
  abstract nameOf(businessId: string): Promise<string>;
  abstract listOwnedBy(userId: string): Promise<BusinessSummary[]>;
  // null both for someone else's business and for one that does not exist.
  abstract findOwned(
    userId: string,
    businessId: string,
  ): Promise<BusinessSummary | null>;
}
