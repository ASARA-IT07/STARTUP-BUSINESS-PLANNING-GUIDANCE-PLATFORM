import type { BusinessSummary } from "@/legal/types/business";

export interface BusinessService {
  // GET /businesses: only the signed-in user's own.
  listBusinesses(): Promise<BusinessSummary[]>;
  // GET /businesses/:id: owner only.
  getBusiness(businessId: string): Promise<BusinessSummary>;
}
