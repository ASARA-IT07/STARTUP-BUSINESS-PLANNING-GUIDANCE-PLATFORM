// Remembers the signed-in person's details in the browser until the backend exists.
// Each account has its own copy, so signing in as someone else never shows the previous person.
import { accountKey } from "./session";

export type User = {
  fullName: string;
  businessName?: string;
  email?: string;
  phone?: string;
  region?: string;
};

const BASE = "asara-user";

export function loadUser(): User | null {
  try {
    const key = accountKey(BASE);
    const raw = key ? window.localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function saveUser(user: User) {
  try {
    const key = accountKey(BASE);
    if (key) window.localStorage.setItem(key, JSON.stringify(user));
  } catch {
    // Storage unavailable: pages fall back to not showing a name.
  }
}

/** The business name, or "your business" when they haven't picked one yet. */
export function businessName(user: User | null): string {
  return user?.businessName?.trim() || "your business";
}

export function firstName(user: User | null): string {
  return user?.fullName.trim().split(/\s+/)[0] ?? "";
}
