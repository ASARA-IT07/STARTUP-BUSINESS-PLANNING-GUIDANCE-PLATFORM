// Who is signed in on this browser (their email), until the backend handles sign-in.

const KEY = "asara-session";

export function getSession(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setSession(email: string) {
  try {
    window.localStorage.setItem(KEY, email);
  } catch {
    // Storage unavailable: the person stays signed in until the page closes.
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/** Storage key for one account's data, e.g. "asara-user:kasun@gmail.com". */
export function accountKey(base: string, email: string | null = getSession()): string | null {
  return email ? `${base}:${email}` : null;
}
