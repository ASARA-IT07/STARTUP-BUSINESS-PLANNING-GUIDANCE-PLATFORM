// Who is signed in on this browser (their email), until the backend handles sign-in.

const KEY = "asara-session";
const ACCESS_TOKEN_KEY = "asara-access-token";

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
    throw new Error("The sign-in session could not be saved in this browser.");
  }
}

export function getAccessToken(): string | null {
  try {
    return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string) {
  try {
    window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
  } catch {
    throw new Error("The sign-in session could not be saved in this browser.");
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(KEY);
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** Storage key for one account's data, e.g. "asara-user:kasun@gmail.com". */
export function accountKey(base: string, email: string | null = getSession()): string | null {
  return email ? `${base}:${email}` : null;
}
