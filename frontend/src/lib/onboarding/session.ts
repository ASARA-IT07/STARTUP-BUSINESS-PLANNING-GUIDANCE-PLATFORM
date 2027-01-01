const KEY = "asara-session";
const TOKEN_KEY = "asara-token";

/** The signed-in email, or null. Legal's AccountGate reads this too. */
export function getSession(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY) ? window.localStorage.getItem(KEY) : null;
  } catch {
    return null;
  }
}

/** The sign-in token for the backend (Authorization: Bearer ...). */
export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSession(email: string, token: string) {
  try {
    window.localStorage.setItem(KEY, email);
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
  }
}

/** Keeps the token, for when the account's email changes. */
export function setSessionEmail(email: string) {
  try {
    window.localStorage.setItem(KEY, email);
  } catch {
  }
}

export const SIGNED_OUT_EVENT = "asara-signed-out";

export function clearSession() {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
  }
  window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
}

export function accountKey(base: string, email: string | null = getSession()): string | null {
  return email ? `${base}:${email}` : null;
}
