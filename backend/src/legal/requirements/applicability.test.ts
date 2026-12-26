import { describe, expect, it } from "vitest";
import { applicability, businessFacts } from "./applicability.js";

const rule = (...allOf: [string, string][]) => ({
  allOf: allOf.map(([fact, equals]) => ({ fact, equals })),
});
const facts = businessFacts({
  businessId: "x",
  name: "Demo",
  type: "Food retail",
  location: "Demo City",
  stage: "Starting",
  classification: {
    sells: "products",
    revenueModel: "",
    employeeCount: 0,
    handlesFood: true,
    handlesAlcohol: false,
    importsExports: null,
    handlesCustomerData: null,
  },
});

const result = (...allOf: [string, string][]) =>
  applicability(rule(...allOf), facts).result;

describe("applicability", () => {
  it("applies when every condition matches, ignoring case and spaces", () => {
    expect(result(["handlesFood", "yes"], ["location", " demo city "])).toBe(
      "applies",
    );
    expect(result(["employeeCount", "0"], ["handlesAlcohol", "no"])).toBe(
      "applies",
    );
  });

  it("applies to everyone when there are no conditions", () => {
    expect(result()).toBe("applies");
  });

  it("is not applicable when one condition does not match", () => {
    expect(result(["handlesFood", "no"])).toBe("not_applicable");
    // A mismatch settles it even if something else is unanswered.
    expect(result(["importsExports", "yes"], ["handlesFood", "no"])).toBe(
      "not_applicable",
    );
  });

  it("is unknown, and says why, when an answer is missing", () => {
    const found = applicability(
      rule(["handlesFood", "yes"], ["importsExports", "yes"]),
      facts,
    );
    expect(found).toEqual({
      result: "unknown",
      reason: "Tell us about: importsExports.",
    });
    expect(result(["revenueModel", "Direct sales"])).toBe("unknown");
  });
});
