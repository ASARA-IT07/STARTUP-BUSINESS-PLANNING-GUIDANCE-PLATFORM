import { Injectable } from "@nestjs/common";
import { AuthProvider } from "./auth.provider.js";
import type { CurrentUser } from "./current-user.js";

// TEMPORARY stand-in, not security: anyone who knows a name below is that
// person. The settings refuse it when NODE_ENV is production.
const USERS = new Map<string, CurrentUser>([
  ["dev-owner", { userId: "demo-user", roles: ["OWNER"] }],
  ["dev-other-owner", { userId: "demo-other-user", roles: ["OWNER"] }],
  ["dev-curator", { userId: "demo-curator", roles: ["CURATOR"] }],
  ["dev-reviewer", { userId: "demo-reviewer", roles: ["REVIEWER"] }],
  // Holds both roles, to show that even they cannot approve their own work.
  [
    "dev-curator-reviewer",
    { userId: "demo-both", roles: ["CURATOR", "REVIEWER"] },
  ],
  [
    "dev-compliance",
    { userId: "demo-compliance", roles: ["COMPLIANCE_REVIEWER"] },
  ],
]);

@Injectable()
export class DevAuthProvider extends AuthProvider {
  authenticate(token: string): Promise<CurrentUser | null> {
    return Promise.resolve(USERS.get(token) ?? null);
  }
}
