import { describe, expect, it } from "vitest";
import {
  applyPreferences,
  DEFAULT_PREFERENCES,
  parsePreferences,
  PREFERENCES_SCRIPT,
  resolveTheme,
} from "@/legal/lib/preferences";

const applied = (raw: string | null, systemDark: boolean) => {
  const root = { dataset: {} as DOMStringMap };
  applyPreferences(parsePreferences(raw), root, systemDark);
  return root.dataset;
};

// Runs the inline script against stand-ins for the browser.
const scripted = (raw: string | null, systemDark: boolean) => {
  const root = { dataset: {} as DOMStringMap };
  new Function("localStorage", "matchMedia", "document", PREFERENCES_SCRIPT)(
    { getItem: () => raw },
    () => ({ matches: systemDark }),
    { getElementById: () => root },
  );
  return root.dataset;
};

describe("theme setting", () => {
  it("follows the device only when set to System", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("falls back to the defaults for anything unreadable", () => {
    for (const raw of [null, "", "not json", "null", '{"theme":"pink"}'])
      expect(parsePreferences(raw)).toEqual(DEFAULT_PREFERENCES);
  });

  it.each([
    null,
    "not json",
    '{"theme":"dark"}',
    '{"theme":"light","textSize":"large","reduceMotion":true}',
    '{"theme":"system"}',
  ])("is applied the same way before the first paint: %s", (raw) => {
    for (const systemDark of [true, false])
      expect({ ...scripted(raw, systemDark) }).toEqual({
        ...applied(raw, systemDark),
      });
  });
});
