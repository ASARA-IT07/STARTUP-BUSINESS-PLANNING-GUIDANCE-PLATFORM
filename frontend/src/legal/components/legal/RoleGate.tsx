"use client";

import { NoPermission } from "@/legal/components/ui/states";
import { useAuth } from "@/legal/context/AuthContext";
import type { Role } from "@/legal/types/auth";

// Hides content in the interface only. The backend must check roles again.
export function RoleGate({
  allow,
  children,
  fallback = <NoPermission />,
}: {
  allow: readonly Role[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { hasAnyRole } = useAuth();
  return hasAnyRole(allow) ? children : fallback;
}
