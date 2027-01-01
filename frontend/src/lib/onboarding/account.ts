import { BackendApiError, backendRequest } from "@/lib/backend-api";
import {
  accountKey,
  clearSession,
  getSession,
  setAccessToken,
  setSession,
} from "./session";
import { saveUser, type User } from "./user";

const DATA_KEYS = ["asara-user", "asara-onboarding"];

type BackendUser = {
  email: string;
  fullName: string;
  phone: string | null;
  region: string | null;
  business: { name: string } | null;
};

type SignedIn = {
  accessToken: string;
  user: BackendUser;
};

function profile(user: BackendUser): User {
  return {
    email: user.email,
    fullName: user.fullName,
    businessName: user.business?.name || undefined,
    phone: user.phone ?? undefined,
    region: user.region ?? undefined,
  };
}

function rememberSignedIn(result: SignedIn) {
  setSession(result.user.email);
  setAccessToken(result.accessToken);
  saveUser(profile(result.user));
}

export async function createAccount(
  email: string,
  password: string,
  user: User,
): Promise<boolean> {
  try {
    const result = await backendRequest<SignedIn>(
      "/auth/signup",
      {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          fullName: user.fullName,
          businessName: user.businessName,
          region: user.region,
        }),
      },
      false,
    );
    rememberSignedIn(result);
    return true;
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 409) return false;
    throw error;
  }
}

export async function signIn(
  email: string,
  password: string,
): Promise<boolean> {
  try {
    const result = await backendRequest<SignedIn>(
      "/auth/login",
      { method: "POST", body: JSON.stringify({ email, password }) },
      false,
    );
    rememberSignedIn(result);
    return true;
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 401) return false;
    throw error;
  }
}

export function signOut() {
  clearSession();
}

export async function updateProfile(
  user: User,
): Promise<User | null> {
  try {
    const updated = await backendRequest<BackendUser>("/me", {
      method: "PATCH",
      body: JSON.stringify({
        fullName: user.fullName,
        email: user.email,
        businessName: user.businessName ?? "",
        phone: user.phone ?? "",
        region: user.region ?? "",
      }),
    });

    const oldEmail = getSession();
    const nextUser = profile(updated);
    if (oldEmail && updated.email !== oldEmail) {
      for (const base of DATA_KEYS) {
        const from = accountKey(base, oldEmail);
        const to = accountKey(base, updated.email);
        if (!from || !to) continue;
        const value = window.localStorage.getItem(from);
        if (value !== null) window.localStorage.setItem(to, value);
        window.localStorage.removeItem(from);
      }
      setSession(updated.email);
    }
    saveUser(nextUser);
    return nextUser;
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 409) return null;
    throw error;
  }
}

export async function deleteAccount() {
  const email = getSession();
  await backendRequest<void>("/me", { method: "DELETE" });
  if (email) {
    for (const base of DATA_KEYS) {
      const key = accountKey(base, email);
      if (key) window.localStorage.removeItem(key);
    }
  }
  clearSession();
}
