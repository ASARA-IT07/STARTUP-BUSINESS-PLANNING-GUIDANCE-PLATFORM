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
  }
}

export function businessName(user: User | null): string {
  return user?.businessName?.trim() || "your business";
}

export function firstName(user: User | null): string {
  return user?.fullName.trim().split(/\s+/)[0] ?? "";
}
