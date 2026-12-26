import { describe, expect, it } from "vitest";
import { applicability, businessFacts } from "@/legal/features/review/publish";
import { createMockServices } from "@/legal/services/mock";
import {
  createDemoData,
  DEMO_BUSINESSES,
} from "@/legal/services/mock/demo-data";

describe("business profile (D4)", () => {
  it("returns one business by id and refuses an unknown one", async () => {
    const { business } = createMockServices();
    const [first] = await business.listBusinesses();
    expect(await business.getBusiness(first.businessId)).toEqual(first);
    await expect(business.getBusiness("someone-else")).rejects.toThrow();
  });

  it("leaves an empty answer out, so the result is unknown", () => {
    const facts = businessFacts(DEMO_BUSINESSES[1]);
    expect(facts).not.toHaveProperty("handlesFood");
    expect(
      applicability({ allOf: [{ fact: "handlesFood", equals: "yes" }] }, facts)
        .result,
    ).toBe("unknown");
  });

  it("has demo checklists that agree with the business facts", () => {
    const { checklist, requirements } = createDemoData(new Date("2026-12-19"));
    for (const item of checklist) {
      const business = DEMO_BUSINESSES.find(
        (b) => b.businessId === item.businessId,
      )!;
      const rule = requirements.find(
        (r) => r.id === item.requirementId,
      )!.applicabilityRule;
      expect(applicability(rule, businessFacts(business)).result, item.id).toBe(
        item.applicability,
      );
    }
  });
});
