"use client";

// Visiting /logout signs the person out, then shows Log in.
// Their answers stay saved with their account for next time.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/onboarding/account";

export default function LogoutPage() {
  const router = useRouter();

  useEffect(() => {
    signOut();
    router.replace("/login");
  }, [router]);

  return null;
}
