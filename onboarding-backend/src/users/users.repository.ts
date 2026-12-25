import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

/** A user as the rest of the app sees it: never with the password hash. */
export type User = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  region: string | null;
  createdAt: Date;
};

const PUBLIC_FIELDS = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  region: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type NewUser = {
  email: string;
  passwordHash: string;
  fullName: string;
  businessName?: string;
  region?: string;
};

/** Emails are stored in lower case: one account per address, however it's typed. */
export const normaliseEmail = (email: string) => email.trim().toLowerCase();

// The only place that reads or writes the users table. The password hash stays in here.
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id }, select: PUBLIC_FIELDS });
  }

  /** For sign-in only: the user and their password hash. */
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const found = await this.prisma.user.findUnique({
      where: { email: normaliseEmail(email) },
      select: { ...PUBLIC_FIELDS, passwordHash: true },
    });
    if (!found) return null;
    const { passwordHash, ...user } = found;
    return { user, passwordHash };
  }

  /**
   * Creates the user with their business and default preferences, all or nothing.
   * A taken email is a 409. (Inserting and catching the unique-email error is safe
   * when two sign-ups race; checking first and then inserting is not.)
   */
  async create(input: NewUser): Promise<User> {
    try {
      return await this.prisma.user.create({
        data: {
          email: normaliseEmail(input.email),
          passwordHash: input.passwordHash,
          fullName: input.fullName,
          region: input.region,
          businesses: { create: { name: input.businessName ?? '' } },
          preferences: { create: {} },
        },
        select: PUBLIC_FIELDS,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }
}
