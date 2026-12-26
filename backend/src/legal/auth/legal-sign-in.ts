import { Injectable, type ExecutionContext } from "@nestjs/common";
import {
  AuthenticationProvider,
  AuthenticationRegistry,
  type AuthenticationResult,
} from "@nestjs/authentication";
import type { Request } from "express";
import type { User } from "../../users/users.repository.js";
import { AuthProvider } from "./auth.provider.js";

// The platform's sign-in check runs on every route and does not know Legal's
// test tokens. On Legal's addresses this asks Legal's AuthProvider first, so both
// checks agree. Anywhere else it stays out, so a test token opens nothing there.
// It can go when the test tokens do.
@Injectable()
export class LegalSignIn extends AuthenticationProvider<User> {
  constructor(
    private readonly auth: AuthProvider,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: -1 });
  }

  async authenticate(
    context: ExecutionContext,
  ): Promise<AuthenticationResult<User> | null> {
    const { originalUrl } = context.switchToHttp().getRequest<Request>();
    if (!originalUrl.startsWith("/api/legal/")) return null;
    const [scheme, token] = (this.header(context, "authorization") ?? "").split(
      " ",
    );
    if (scheme?.toLowerCase() !== "bearer" || !token) return null;
    const found = await this.auth.authenticate(token);
    // Legal's routes read their user from Legal's own guard, never from here.
    return found && { user: { id: found.userId } as User };
  }
}
