import type { CurrentUser } from "./current-user.js";

// The slot the platform's login plugs into: see PlatformAuthProvider.
export abstract class AuthProvider {
  // null means the token is not accepted.
  abstract authenticate(token: string): Promise<CurrentUser | null>;
}
