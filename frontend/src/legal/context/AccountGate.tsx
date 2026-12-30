"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { getSession } from "@/lib/onboarding/session";
import { LoadingSkeleton } from "@/legal/components/ui/states";

const ACCOUNT_KEY = "legal.account";

function subscribe(listener: () => void) {
  // Signing in or out in another tab.
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

// What the last account left in this tab (test role, demo answers) is not for the next one.
function forgetOtherAccount(email: string) {
  try {
    const last = window.sessionStorage.getItem(ACCOUNT_KEY);
    if (last === email) return;
    if (last !== null) {
      for (const key of Object.keys(window.sessionStorage))
        if (key.startsWith("legal.")) window.sessionStorage.removeItem(key);
    }
    window.sessionStorage.setItem(ACCOUNT_KEY, email);
  } catch {
    // Storage can be blocked; then nothing was kept either.
  }
}

// Legal opens only for someone signed in with the team's login, which stays the
// team's: this only reads who it is. A visitor is sent to the login page.
export function AccountGate({
  children,
}: {
  children: (email: string) => React.ReactNode;
}) {
  const router = useRouter();
  // undefined: not known yet, because the server cannot see the browser's storage.
  const email = useSyncExternalStore<string | null | undefined>(
    subscribe,
    getSession,
    () => undefined,
  );

  useEffect(() => {
    if (email === null) router.replace("/login");
  }, [email, router]);

  if (!email) return <LoadingSkeleton />;
  forgetOtherAccount(email);
  return children(email);
}
