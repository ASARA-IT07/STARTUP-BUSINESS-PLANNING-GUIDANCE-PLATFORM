import { api, ApiError, OFFLINE_MESSAGE } from "./api";
import { cacheLayout, type DashboardLayout } from "./dashboard-layout";
import { cacheProgress, type Progress } from "./progress";
import { accountKey, clearSession, getSession, setSession, setSessionEmail } from "./session";
import { applySavedTheme, cacheTheme, isHexColour, resolveTheme } from "./theme";
import { fromServer, saveUser, type ServerUser, type User } from "./user";

// This browser's copies of the signed-in account's data (the backend has the real ones).
const DATA_KEYS = ["asara-user", "asara-onboarding", "asara-theme", "asara-dashboard"];

export type Result = { ok: true } | { ok: false; reason: "taken" | "wrong" | "other"; message: string };

type SignedIn = { accessToken: string; user: ServerUser };
type ServerProgress = { answers: Progress["answers"]; currentId: string; completed: boolean };
type ServerPreferences = {
  theme: { brand: string; accent: string | null } | null;
  dashboardLayout: DashboardLayout | null;
};

function failure(error: unknown): Result {
  if (error instanceof ApiError && error.status === 409)
    return { ok: false, reason: "taken", message: "There's already an account with this email." };
  if (error instanceof ApiError && error.status === 401)
    return { ok: false, reason: "wrong", message: "The email and password don't match." };
  return { ok: false, reason: "other", message: error instanceof ApiError ? error.message : OFFLINE_MESSAGE };
}

function forgetCopies(email: string | null) {
  for (const base of DATA_KEYS) {
    const key = accountKey(base, email);
    if (key) window.localStorage.removeItem(key);
  }
}

/** Signs in with the token and copies the account's data into this browser. */
async function startSession({ accessToken, user }: SignedIn) {
  forgetCopies(user.email);
  setSession(user.email, accessToken);
  try {
    saveUser(fromServer(user));
    const [progress, preferences] = await Promise.all([
      api<ServerProgress>("/onboarding/progress").catch((error) => {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }),
      api<ServerPreferences>("/me/preferences"),
    ]);
    cacheProgress(progress && { answers: progress.answers, currentId: progress.currentId, completed: progress.completed });
    const theme = preferences.theme;
    cacheTheme(
      theme && isHexColour(theme.brand)
        ? resolveTheme({ brand: theme.brand, accent: isHexColour(theme.accent) ? theme.accent : null })
        : null,
    );
    cacheLayout(preferences.dashboardLayout);
  } catch (error) {
    forgetCopies(user.email);
    clearSession();
    throw error;
  } finally {
    applySavedTheme();
  }
}

export async function createAccount(
  email: string,
  password: string,
  user: { fullName: string; businessName?: string },
): Promise<Result> {
  try {
    const signedIn = await api<SignedIn>("/auth/signup", {
      method: "POST",
      signedIn: false,
      body: { fullName: user.fullName, email, password, businessName: user.businessName },
    });
    await startSession(signedIn);
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

export async function signIn(email: string, password: string): Promise<Result> {
  try {
    const signedIn = await api<SignedIn>("/auth/login", {
      method: "POST",
      signedIn: false,
      body: { email, password },
    });
    await startSession(signedIn);
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

export function signOut() {
  if (getSession()) api("/auth/logout", { method: "POST" }).catch(() => {});
  forgetCopies(getSession());
  clearSession();
  applySavedTheme();
}

/** Removes the account and everything saved for it, then signs out. */
export async function deleteAccount(): Promise<Result> {
  try {
    await api("/me", { method: "DELETE" });
  } catch (error) {
    return failure(error);
  }
  forgetCopies(getSession());
  clearSession();
  applySavedTheme();
  return { ok: true };
}

/** Saves Settings → Profile. A new email moves the account (and this browser's copies) to it. */
export async function updateProfile(next: User): Promise<Result> {
  const oldEmail = getSession();
  let saved: ServerUser;
  try {
    saved = await api<ServerUser>("/me", {
      method: "PATCH",
      body: {
        fullName: next.fullName,
        email: next.email,
        businessName: next.businessName ?? "",
        phone: next.phone ?? "",
        region: next.region ?? "",
      },
    });
  } catch (error) {
    return failure(error);
  }

  if (oldEmail && saved.email !== oldEmail) {
    for (const base of DATA_KEYS) {
      const from = accountKey(base, oldEmail);
      const to = accountKey(base, saved.email);
      const value = from && window.localStorage.getItem(from);
      if (to && value) window.localStorage.setItem(to, value);
      if (from) window.localStorage.removeItem(from);
    }
    setSessionEmail(saved.email);
  }
  saveUser(fromServer(saved));
  return { ok: true };
}

/** Settings → "Download my data": everything the backend holds about the account. */
export function exportData(): Promise<unknown> {
  return api("/me/export");
}
