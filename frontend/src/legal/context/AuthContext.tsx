"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, use } from "react";
import { createSessionStore } from "@/legal/context/session-store";
import { ROLES, type Role } from "@/legal/types/auth";

interface Auth {
  roles: Role[];
  hasAnyRole: (allowed: readonly Role[]) => boolean;
  setRoles: (roles: Role[]) => void;
}

const AuthContext = createContext<Auth | null>(null);
const useStoredRoles = createSessionStore("legal.dev.roles", "OWNER");

// Mocked until the team's sign-in connects.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [stored, setStored] = useStoredRoles();
  const client = useQueryClient();
  const roles = ROLES.filter((role) => stored.split(",").includes(role));

  const value: Auth = {
    roles,
    hasAnyRole: (allowed) => allowed.some((role) => roles.includes(role)),
    setRoles: (next) => {
      setStored(next.join(","));
      // What a user may see depends on their role, so cached answers are dropped.
      void client.resetQueries({ queryKey: ["legal"] });
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const auth = use(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
