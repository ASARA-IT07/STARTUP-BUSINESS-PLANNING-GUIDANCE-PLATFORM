"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, use } from "react";
import { ErrorState, LoadingSkeleton } from "@/legal/components/ui/states";
import { TEST_VALUES } from "@/legal/config/features";
import { createSessionStore } from "@/legal/context/session-store";
import { services } from "@/legal/services";
import { ROLES, type Role } from "@/legal/types/auth";

interface Auth {
  roles: Role[];
  hasAnyRole: (allowed: readonly Role[]) => boolean;
}

const AuthContext = createContext<Auth | null>(null);
const useTestRoles = createSessionStore("legal.dev.roles", "OWNER");

// The role is the one the server has for the signed-in account. It decides only what
// is shown: the server checks the role again on every request.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [testRoles] = useTestRoles();
  const account = useQuery({
    queryKey: ["account", "roles"],
    queryFn: () => services.account.getRoles(),
    // The automated tests choose a role instead.
    enabled: !TEST_VALUES,
  });

  if (!TEST_VALUES && account.error)
    return (
      <ErrorState
        message={account.error.message}
        onRetry={() => void account.refetch()}
      />
    );
  if (!TEST_VALUES && !account.data) return <LoadingSkeleton />;

  const held = TEST_VALUES
    ? testRoles.split(",")
    : (account.data as readonly string[]);
  const roles = ROLES.filter((role) => held.includes(role));
  const value: Auth = {
    roles,
    hasAnyRole: (allowed) => allowed.some((role) => roles.includes(role)),
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const auth = use(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
