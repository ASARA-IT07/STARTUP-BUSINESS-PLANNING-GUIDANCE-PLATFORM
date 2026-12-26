import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";
import type { CurrentUser, Role } from "./current-user.js";

export { IS_PUBLIC, Public } from "../../auth/public.decorator.js";

// Not "user": the platform's sign-in keeps its own user there.
export type SignedInRequest = Request & { legalUser?: CurrentUser };

export const ROLES = "legal:roles";

// The signed-in user needs at least one of these roles.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const User = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<SignedInRequest>().legalUser,
);
