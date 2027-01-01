import { NotFoundException } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
import type { User } from "../users/users.repository.js";

/** The signed-in user's business. It always comes from the sign-in, never from the request. */
export function businessIdOf(user: User): string {
  if (!user.business) throw new NotFoundException("Business not found");
  return user.business.id;
}

// Prisma's error codes: https://www.prisma.io/docs/orm/reference/error-reference
const hasCode = (error: unknown, code: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

/** The same value is already saved, e.g. two items with one code. */
export const isDuplicate = (error: unknown) => hasCode(error, "P2002");

/** Another row still uses this one, e.g. a category with items. */
export const isStillUsed = (error: unknown) => hasCode(error, "P2003");

/** No row matched, or it belongs to another business. */
export const isMissing = (error: unknown) => hasCode(error, "P2025");
