import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthProvider } from "./auth.provider.js";
import { isRole } from "./current-user.js";
import { IS_PUBLIC, type SignedInRequest } from "./decorators.js";

// Check 1: are you signed in?
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthProvider,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    const request = context.switchToHttp().getRequest<SignedInRequest>();
    const [scheme, token] = (request.headers.authorization ?? "").split(" ");
    const user =
      scheme?.toLowerCase() === "bearer" && token
        ? await this.auth.authenticate(token)
        : null;
    if (!user) throw new UnauthorizedException("Sign in to continue.");
    // Any role Legal does not know is dropped. Without a known one, refuse.
    const roles = user.roles.filter(isRole);
    if (roles.length === 0)
      throw new ForbiddenException("Your role does not allow this.");
    request.legalUser = { ...user, roles };
    return true;
  }
}
