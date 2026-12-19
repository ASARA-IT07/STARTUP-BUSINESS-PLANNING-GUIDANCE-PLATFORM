// Stored test settings (role, person, business and so on) are read in development
// and in the browser tests' own build. A normal production build ignores them.
export const TEST_VALUES =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_TEST_BUILD === "on";

// Set only by the Docker demo, which has no real login: it shows the "Demo
// sign-in" switcher, and reads the three values that switcher stores.
export const DEMO_SIGN_IN = process.env.NEXT_PUBLIC_DEMO_SIGN_IN === "on";
const SIGN_IN_KEYS = [
  "legal.dev.roles",
  "legal.dev.person",
  "legal.dev.business",
];

export const canReadStored = (key: string) =>
  TEST_VALUES || (DEMO_SIGN_IN && SIGN_IN_KEYS.includes(key));

export function testValue(key: string): string | null {
  if (!canReadStored(key)) return null;
  try {
    return globalThis.sessionStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

// Evidence review (D2) is not approved yet, so it is off unless switched on.
// To switch it on: NEXT_PUBLIC_EVIDENCE_REVIEW=on. The real backend needs the same setting.
export const REVIEW_KEY = "legal.dev.review";
export const REVIEW_DEFAULT =
  process.env.NEXT_PUBLIC_EVIDENCE_REVIEW === "on" ? "on" : "off";

export function isReviewOn(): boolean {
  // The test toggle, where allowed, wins over the setting.
  return (testValue(REVIEW_KEY) || REVIEW_DEFAULT) === "on";
}

// Test switch: makes the demo assistant fail.
export const ASSISTANT_DOWN_KEY = "legal.dev.assistant-down";

export function isAssistantDown(): boolean {
  return testValue(ASSISTANT_DOWN_KEY) === "on";
}

// Stand-in for sign-in: which demo person is using the app.
export const USER_KEY = "legal.dev.person";
// The test names exist only in development; a production build shows neutral ones.
export const USERS =
  process.env.NODE_ENV === "production"
    ? [
        { value: "demo-person-a", label: "Demo user" },
        { value: "demo-person-b", label: "Second demo user" },
      ]
    : [
        { value: "demo-person-a", label: "Person A" },
        { value: "demo-person-b", label: "Person B" },
      ];
export function currentUser() {
  return testValue(USER_KEY) || USERS[0].value;
}
