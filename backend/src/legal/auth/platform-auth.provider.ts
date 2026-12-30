import { Inject, Injectable } from "@nestjs/common";
import { JwtError, JwtVerifier } from "@nestjs/authentication";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { UsersRepository } from "../../users/users.repository.js";
import { AuthProvider } from "./auth.provider.js";
import type { CurrentUser } from "./current-user.js";
import { DevAuthProvider } from "./dev-auth.provider.js";

// Real accounts. The role is read from the database on every call, so a changed
// role or a deleted account takes effect at once.
@Injectable()
export class PlatformAuthProvider extends AuthProvider {
  private readonly verifier: JwtVerifier;
  // Legal's test tokens, until its pages use the real login.
  private readonly testTokens: DevAuthProvider | null;

  constructor(
    @Inject(ENV) env: Env,
    private readonly users: UsersRepository,
  ) {
    super();
    this.verifier = new JwtVerifier({ key: env.JWT_SECRET });
    this.testTokens = env.AUTH_MODE === "dev" ? new DevAuthProvider() : null;
  }

  async authenticate(token: string): Promise<CurrentUser | null> {
    const testUser = await this.testTokens?.authenticate(token);
    if (testUser) return testUser;
    const userId = await this.verify(token);
    const user = userId ? await this.users.findById(userId) : null;
    return user && { userId: user.id, roles: [user.role] };
  }

  // The user id in a token we signed that has not expired, or null.
  private async verify(token: string): Promise<string | null> {
    try {
      return (await this.verifier.verify(token)).sub ?? null;
    } catch (error) {
      if (error instanceof JwtError) return null;
      throw error;
    }
  }
}
