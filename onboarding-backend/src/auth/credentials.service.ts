import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { UsersRepository, type User } from '../users/users.repository.js';
import type { SignUpBody } from './auth.schemas.js';

// Creating accounts and checking passwords. Passwords are hashed with scrypt
// (slow on purpose, so a stolen database is hard to crack); never stored as typed.
@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(body: SignUpBody): Promise<User> {
    return this.users.create({
      email: body.email,
      passwordHash: await this.passwordHasher.hash(body.password),
      fullName: body.fullName,
      businessName: body.businessName,
      region: body.region,
    });
  }

  /** The user, or null when the email or the password is wrong. */
  async verify(email: string, password: string): Promise<User | null> {
    const found = await this.users.findCredentials(email);
    // Always check a hash, even for an unknown email (verify() then uses a dummy one):
    // answering faster for unknown emails would tell anyone which emails have accounts.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(found.user.id, await this.passwordHasher.hash(password));
    }
    return found.user;
  }
}
