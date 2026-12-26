import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Role } from "./current-user.js";
import { ROLES, type SignedInRequest } from "./decorators.js";

// Check 2: does your role allow this?
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES,
      [context.getHandler(), context.getClass()],
    );
    if (!allowed) return true;
    const { legalUser } = context.switchToHttp().getRequest<SignedInRequest>();
    if (legalUser?.roles.some((role) => allowed.includes(role))) return true;
    throw new ForbiddenException("Your role does not allow this.");
  }
}
