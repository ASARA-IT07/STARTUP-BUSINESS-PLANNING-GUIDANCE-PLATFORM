import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { UsersRepository, type User } from '../users/users.repository.js';

// Runs on every request with "Authorization: Bearer <token>": checks the token's
// signature and expiry, then loads the user fresh from the database, so a deleted
// account stops working at once even if its token hasn't expired.
@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super(); // verifies with the module's accessToken settings (app.module.ts)
    registry.registerProvider(this);
  }

  validate({ sub }: JwtClaims) {
    return sub ? this.users.findById(sub) : null;
  }
}
