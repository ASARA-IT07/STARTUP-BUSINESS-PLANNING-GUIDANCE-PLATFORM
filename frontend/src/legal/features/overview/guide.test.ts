import { describe, expect, it } from "vitest";
import { guideSteps } from "@/legal/features/overview/guide";

const nothing = {
  businessKnown: false,
  completed: 0,
  evidence: 0,
  actions: 0,
  reminders: 0,
  questions: 0,
};

describe("the owner's first steps", () => {
  it("start undone for a new account", () => {
    expect(guideSteps(nothing).some((step) => step.done)).toBe(false);
  });

  it("tick only what the owner has saved", () => {
    const done = guideSteps({ ...nothing, evidence: 2 }).filter((s) => s.done);
    expect(done.map((s) => s.title)).toEqual(["Add your first evidence"]);
  });
});
