import { describe, expect, it } from "vitest";
import { fromAnswers } from "./business-answers.js";

describe("business details from the questionnaire", () => {
  it("leaves everything unknown when nothing is answered", () => {
    const { type, stage, classification } = fromAnswers({});
    expect([type, stage, ...Object.values(classification)]).toEqual(
      Array(9).fill(null),
    );
  });

  it("reads a food business run alone", () => {
    expect(
      fromAnswers({ sell: "food", journey: "planning", team: "solo" }),
    ).toMatchObject({
      type: "Food retail",
      stage: "Starting",
      classification: {
        sells: "products",
        handlesFood: true,
        employeeCount: 0,
      },
    });
  });

  it("uses the main source of a mix, without saying what else it sells", () => {
    expect(fromAnswers({ sell: "mix", mainSource: "services" })).toMatchObject({
      type: "Services",
      classification: { sells: null, handlesFood: null },
    });
  });

  it("never guesses the size of a team or whether food is handled", () => {
    expect(fromAnswers({ sell: "physical", team: "small" })).toMatchObject({
      type: "Other",
      classification: { employeeCount: null, handlesFood: null },
    });
  });
});
