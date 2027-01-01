"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { getSession, SIGNED_OUT_EVENT } from "@/lib/onboarding/session";

function subscribe(listener: () => void) {
  window.addEventListener(SIGNED_OUT_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(SIGNED_OUT_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function RequireSignIn({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const signedIn = Boolean(useSyncExternalStore(subscribe, getSession, () => null));

  useEffect(() => {
    if (!signedIn) router.replace("/login");
  }, [signedIn, router]);

  return signedIn ? <>{children}</> : null;
}
