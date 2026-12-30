import { testValue } from "@/legal/config/features";

export const SCENARIOS = ["normal", "slow", "empty", "error"] as const;
export type Scenario = (typeof SCENARIOS)[number];
export const SCENARIO_KEY = "legal.dev.scenario";

// Testing aid: lets the dev switcher force slow, empty or failing answers.
export function currentScenario(): Scenario {
  const stored = testValue(SCENARIO_KEY);
  return SCENARIOS.find((item) => item === stored) ?? "normal";
}

export async function respond<T>(read: () => T, whenEmpty?: T): Promise<T> {
  const scenario = currentScenario();
  if (scenario === "slow") await new Promise((done) => setTimeout(done, 2000));
  if (scenario === "error") throw new Error("Demo error: the request failed.");
  if (scenario === "empty" && whenEmpty !== undefined) return whenEmpty;
  // A copy, so a page can never change the stored demo records by accident.
  return structuredClone(read());
}
