import { afterEach, describe, expect, it, vi } from "vitest";

// Loads the settings as a given kind of build would, with test values stored.
async function load(nodeEnv: string, testBuild: string) {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("NEXT_PUBLIC_LEGAL_API_MODE", "");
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
    sample: features.MOCK_DATA,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("stored test settings", () => {
  it.each(["production", "development"])(
    "are ignored in %s",
    async (nodeEnv) => {
      expect(await load(nodeEnv, "")).toEqual({
        user: "demo-person-a",
        down: false,
        scenario: "normal",
        sample: false,
      });
    },
  );

  it.each([
    ["test", ""],
    ["production", "on"],
  ])("work in %s with test build '%s'", async (nodeEnv, testBuild) => {
    expect(await load(nodeEnv, testBuild)).toEqual({
      user: "demo-person-b",
      down: true,
      scenario: "error",
      sample: true,
    });
  });
});
