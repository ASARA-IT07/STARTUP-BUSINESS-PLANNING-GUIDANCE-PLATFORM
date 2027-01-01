// The automated tests choose a role, person and business through stored test settings.
// Every other build ignores them and follows the signed-in account.
export const TEST_VALUES =
  process.env.NODE_ENV === "test" ||
  process.env.NEXT_PUBLIC_LEGAL_TEST_BUILD === "on";

// The built-in sample records are for the tests only. A signed-in account always gets
// its own records from the server, so a new account starts empty.
export const MOCK_DATA =
  TEST_VALUES && process.env.NEXT_PUBLIC_LEGAL_API_MODE !== "http";

export function testValue(key: string): string | null {
  if (!TEST_VALUES) return null;
  try {
    return globalThis.sessionStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

// Test switch: makes the demo assistant fail.
export const ASSISTANT_DOWN_KEY = "legal.dev.assistant-down";

export function isAssistantDown(): boolean {
  return testValue(ASSISTANT_DOWN_KEY) === "on";
}

// Who the tests act as.
export const USER_KEY = "legal.dev.person";
export const TEST_PERSON = "demo-person-a";

export const currentUser = () => testValue(USER_KEY) || TEST_PERSON;
