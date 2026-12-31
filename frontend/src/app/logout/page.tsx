"use client";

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
