import type { Role } from "../../generated/prisma/enums.js";

export type { Role };

// Who is signed in. Comes only from the sign-in provider, never from the
// request body or address.
export interface CurrentUser {
  userId: string;
  roles: Role[];
}
