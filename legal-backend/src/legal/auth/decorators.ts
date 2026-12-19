import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";
import type { CurrentUser, Role } from "./current-user.js";

export type SignedInRequest = Request & { user?: CurrentUser };

export const IS_PUBLIC = "legal:public";
export const ROLES = "legal:roles";

// No sign-in needed. Everything without this label needs it.
export const Public = () => SetMetadata(IS_PUBLIC, true);

// The signed-in user needs at least one of these roles.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const User = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<SignedInRequest>().user,
);
