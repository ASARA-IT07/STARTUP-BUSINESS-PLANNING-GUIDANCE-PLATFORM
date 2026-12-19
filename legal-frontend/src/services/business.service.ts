import type { BusinessSummary } from "@/types/business";

export interface BusinessService {
  listBusinesses(): Promise<BusinessSummary[]>;
}
