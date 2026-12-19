import { Injectable } from "@nestjs/common";
import { BusinessContext, type BusinessSummary } from "./business-context.js";

// Stand-in until the Business Profile module connects. All fictional. The first
// two match the frontend demo and the seed; the third belongs to someone else.
const BUSINESSES: { ownerId: string; business: BusinessSummary }[] = [
  {
    ownerId: "demo-user",
    business: {
      businessId: "demo-biz-a",
      name: "Demo Bakery",
      type: "Food retail",
      location: "Demo City",
      stage: "Starting",
      registeredOn: "2026-01-10",
      classification: {
        sells: "products",
        revenueModel: "Direct sales",
        employeeCount: 3,
        handlesFood: true,
        handlesAlcohol: false,
        importsExports: false,
        handlesCustomerData: true,
      },
    },
  },
  {
    ownerId: "demo-user",
    business: {
      businessId: "demo-biz-b",
      name: "Demo Design Studio",
      type: "Services",
      location: "Sample Town",
      stage: "Operating",
      registeredOn: "2025-12-01",
      classification: {
        sells: "services",
        revenueModel: null,
        employeeCount: null,
        handlesFood: null,
        handlesAlcohol: null,
        importsExports: false,
        handlesCustomerData: true,
      },
    },
  },
  {
    ownerId: "demo-other-user",
    business: {
      businessId: "demo-biz-c",
      name: "Demo Other Shop",
      type: "Other",
      location: "Example Village",
      stage: "Operating",
      classification: {
        sells: "both",
        revenueModel: null,
        employeeCount: null,
        handlesFood: null,
        handlesAlcohol: null,
        importsExports: null,
        handlesCustomerData: null,
      },
    },
  },
];

@Injectable()
export class MockBusinessContext extends BusinessContext {
  nameOf(businessId: string): Promise<string> {
    const found = BUSINESSES.find((b) => b.business.businessId === businessId);
    return Promise.resolve(found?.business.name ?? "Unknown business");
  }

  listOwnedBy(userId: string): Promise<BusinessSummary[]> {
    return Promise.resolve(
      BUSINESSES.filter((b) => b.ownerId === userId).map((b) => b.business),
    );
  }

  async findOwned(
    userId: string,
    businessId: string,
  ): Promise<BusinessSummary | null> {
    const owned = await this.listOwnedBy(userId);
    return owned.find((b) => b.businessId === businessId) ?? null;
  }
}
