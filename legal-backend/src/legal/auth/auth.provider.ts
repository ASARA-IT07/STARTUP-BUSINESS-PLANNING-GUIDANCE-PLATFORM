import type { CurrentUser } from "./current-user.js";

// The slot a real login plugs into. When the team's JWT exists, a class that
// verifies it replaces DevAuthProvider and nothing else changes.
export abstract class AuthProvider {
  // null means the token is not accepted.
  abstract authenticate(token: string): Promise<CurrentUser | null>;
}
