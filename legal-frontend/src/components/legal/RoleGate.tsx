"use client";

import { NoPermission } from "@/components/ui/states";
import { useAuth } from "@/context/AuthContext";
import type { Role } from "@/types/auth";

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
