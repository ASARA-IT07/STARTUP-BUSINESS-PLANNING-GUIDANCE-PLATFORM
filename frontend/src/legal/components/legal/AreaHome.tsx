"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoadingSkeleton } from "@/legal/components/ui/states";
import { AREAS } from "@/legal/config/navigation";
import { useAuth } from "@/legal/context/AuthContext";

// Sends each person to their own Legal area: an owner to the overview, a curator
// or administrator to theirs.
export function AreaHome() {
  const router = useRouter();
  const { roles } = useAuth();
  const home =
    AREAS.find((area) => roles.includes(area.role))?.href ?? "/legal";

  useEffect(() => router.replace(home), [router, home]);

  return <LoadingSkeleton />;
}
