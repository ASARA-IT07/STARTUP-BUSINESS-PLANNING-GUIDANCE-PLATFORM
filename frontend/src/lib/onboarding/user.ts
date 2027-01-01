import { accountKey } from "./session";

export type User = {
  fullName: string;
  businessName?: string;
  email?: string;
  phone?: string;
  region?: string;
  role?: "OWNER" | "CURATOR" | "ADMIN";
};

/** A user as the backend sends it (GET /api/me, sign-in). */
export type ServerUser = {
  email: string;
  fullName: string;
  phone: string | null;
  region: string | null;
  role: "OWNER" | "CURATOR" | "ADMIN";
  business: { id: string; name: string } | null;
};

export function fromServer(user: ServerUser): User {
  return {
    fullName: user.fullName,
    businessName: user.business?.name || undefined,
    email: user.email,
    phone: user.phone ?? undefined,
    region: user.region ?? undefined,
    role: user.role,
  };
}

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
