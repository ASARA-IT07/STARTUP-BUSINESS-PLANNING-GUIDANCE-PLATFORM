"use client";

// Wraps pages that belong to a signed-in person (questions, Resume, Review, Result,
// Dashboard, Settings). Signed-out visitors are sent to Log in instead.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "@/lib/onboarding/session";

export function RequireSignIn({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const signedIn = Boolean(getSession());

  useEffect(() => {
    if (!signedIn) router.replace("/login");
  }, [signedIn, router]);

  return signedIn ? <>{children}</> : null;
}
