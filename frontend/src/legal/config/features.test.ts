import { afterEach, describe, expect, it, vi } from "vitest";

// Loads the settings as a given kind of build would, with test values stored.
async function load(nodeEnv: string, testBuild: string) {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("NEXT_PUBLIC_LEGAL_TEST_BUILD", testBuild);
  const stored: Record<string, string> = {
    "legal.dev.person": "demo-person-b",
    "legal.dev.assistant-down": "on",
    "legal.dev.scenario": "error",
  };
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored[key] ?? null,
  });
  const features = await import("@/legal/config/features");
  const { currentScenario } = await import("@/legal/services/mock/scenario");
  return {
    user: features.currentUser(),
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
      down: true,
      scenario: "error",
    });
  });
});

describe("the Docker demo sign-in", () => {
  it("reads only who is signed in, not the other test settings", async () => {
    vi.stubEnv("NEXT_PUBLIC_LEGAL_DEMO_SIGN_IN", "on");
    expect(await load("production", "")).toEqual({
      user: "demo-person-b",
      down: false,
      scenario: "normal",
    });
  });
});
