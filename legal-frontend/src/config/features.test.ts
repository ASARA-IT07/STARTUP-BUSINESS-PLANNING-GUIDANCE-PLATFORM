import { afterEach, describe, expect, it, vi } from "vitest";

// Loads the settings as a given kind of build would, with test values stored.
async function load(nodeEnv: string, testBuild: string) {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("NEXT_PUBLIC_TEST_BUILD", testBuild);
  const stored: Record<string, string> = {
    "legal.dev.person": "demo-person-b",
    "legal.dev.review": "on",
    "legal.dev.assistant-down": "on",
    "legal.dev.scenario": "error",
  };
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored[key] ?? null,
  });
  const features = await import("@/config/features");
  const { currentScenario } = await import("@/services/mock/scenario");
  return {
    user: features.currentUser(),
    review: features.isReviewOn(),
    down: features.isAssistantDown(),
    scenario: currentScenario(),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("stored test settings", () => {
  it("are ignored by a normal production build", async () => {
    expect(await load("production", "")).toEqual({
      user: "demo-person-a",
      review: false,
      down: false,
      scenario: "normal",
    });
  });

  it.each([
    ["development", ""],
    ["production", "on"],
  ])("work in %s with test build '%s'", async (nodeEnv, testBuild) => {
    expect(await load(nodeEnv, testBuild)).toEqual({
      user: "demo-person-b",
      review: true,
      down: true,
      scenario: "error",
    });
  });
});

describe("the Docker demo sign-in", () => {
  it("reads only who is signed in, not the other test settings", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_SIGN_IN", "on");
    expect(await load("production", "")).toEqual({
      user: "demo-person-b",
      review: false,
      down: false,
      scenario: "normal",
    });
  });
});
