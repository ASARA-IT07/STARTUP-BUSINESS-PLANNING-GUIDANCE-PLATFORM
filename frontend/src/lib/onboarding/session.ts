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
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
  }
}

export function accountKey(base: string, email: string | null = getSession()): string | null {
  return email ? `${base}:${email}` : null;
}
