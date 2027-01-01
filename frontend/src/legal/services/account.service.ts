import type { Role } from "@/legal/types/auth";

export interface AccountService {
  // GET /me: the roles the server knows for the signed-in account.
  getRoles(): Promise<Role[]>;
}
