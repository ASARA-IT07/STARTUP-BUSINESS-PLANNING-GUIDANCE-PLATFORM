import { Role } from "../../generated/prisma/enums.js";

export type { Role };

// The only roles Legal accepts from the sign-in: OWNER, CURATOR and ADMIN.
export const isRole = (value: string): value is Role =>
  (Object.values(Role) as string[]).includes(value);

// Who is signed in. Comes only from the sign-in provider, never from the
// request body or address.
export interface CurrentUser {
  userId: string;
  roles: Role[];
}
