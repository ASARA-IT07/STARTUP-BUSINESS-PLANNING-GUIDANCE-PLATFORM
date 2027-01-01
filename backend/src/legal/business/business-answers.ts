import type { BusinessSummary } from "./business-context.js";

const STAGES: Record<string, string> = {
  idea: "Idea",
  planning: "Starting",
  running: "Operating",
};

// What the questionnaire answers say about a business. null: not answered, never
// guessed. The question ids are in frontend/src/lib/onboarding/questions.ts.
export function fromAnswers(
  answers: Record<string, unknown>,
): Pick<BusinessSummary, "type" | "stage" | "classification"> {
  const { sell, journey, team } = answers;
  const main = sell === "mix" ? answers.mainSource : sell;
  const goods = main === "physical" || main === "digital" || main === "food";
  let type: BusinessSummary["type"] = null;
  if (main === "food") type = "Food retail";
  else if (main === "services") type = "Services";
  else if (goods) type = "Other";
  let sells: BusinessSummary["classification"]["sells"] = null;
  // A mix names only its main source, so what else it sells is not known.
  if (sell !== "mix") {
    if (main === "services") sells = "services";
    else if (goods) sells = "products";
  }
  return {
    type,
    stage: STAGES[String(journey)] ?? null,
    classification: {
      sells,
      revenueModel: null,
      // "Just me" counts the owner, who is not an employee.
      employeeCount: team === "solo" ? 0 : null,
      handlesFood: main === "food" ? true : null,
      handlesAlcohol: null,
      importsExports: null,
      handlesCustomerData: null,
    },
  };
}
