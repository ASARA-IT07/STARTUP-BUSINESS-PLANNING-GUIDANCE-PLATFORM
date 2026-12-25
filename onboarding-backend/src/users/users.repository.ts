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
  /** Their business (the first one, while the app has one per user). Other modules use its id. */
  business: { id: string; name: string } | null;
};

const PUBLIC_FIELDS = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  region: true,
  createdAt: true,
  businesses: { select: { id: true, name: true }, orderBy: { createdAt: 'asc' }, take: 1 },
} satisfies Prisma.UserSelect;

type PublicRow = Prisma.UserGetPayload<{ select: typeof PUBLIC_FIELDS }>;

function toUser({ businesses, ...rest }: PublicRow): User {
  return { ...rest, business: businesses[0] ?? null };
}

export type NewUser = {
  email: string;
  passwordHash: string;
  fullName: string;
  businessName?: string;
  region?: string;
};

/** Profile fields a user may change. Missing = unchanged; null = cleared (phone, region). */
export type ProfileChanges = {
  fullName?: string;
  email?: string;
  phone?: string | null;
  region?: string | null;
  businessName?: string;
};

/** Emails are stored in lower case: one account per address, however it's typed. */
export const normaliseEmail = (email: string) => email.trim().toLowerCase();

const EMAIL_TAKEN = 'An account with this email already exists';

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

// The only place that reads or writes the users table. The password hash stays in here.
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id }, select: PUBLIC_FIELDS });
    return row ? toUser(row) : null;
  }

  /** For sign-in only: the user and their password hash. */
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const found = await this.prisma.user.findUnique({
      where: { email: normaliseEmail(email) },
      select: { ...PUBLIC_FIELDS, passwordHash: true },
    });
    if (!found) return null;
    const { passwordHash, ...row } = found;
    return { user: toUser(row), passwordHash };
  }

  /**
   * Creates the user with their business and default preferences, all or nothing.
   * A taken email is a 409. (Inserting and catching the unique-email error is safe
   * when two sign-ups race; checking first and then inserting is not.)
   */
  async create(input: NewUser): Promise<User> {
    try {
      const row = await this.prisma.user.create({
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
      return toUser(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(EMAIL_TAKEN);
      throw error;
    }
  }

  /** Updates the profile and business name together. A taken email is a 409. */
  async updateProfile(id: string, changes: ProfileChanges): Promise<User> {
    const { businessName, email, ...profile } = changes;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.user.update({
          where: { id },
          data: { ...profile, ...(email !== undefined && { email: normaliseEmail(email) }) },
          select: PUBLIC_FIELDS,
        });
        const business = row.businesses[0];
        if (businessName === undefined) return toUser(row);
        if (business) {
          await tx.business.update({ where: { id: business.id }, data: { name: businessName } });
          return toUser({ ...row, businesses: [{ ...business, name: businessName }] });
        }
        const created = await tx.business.create({
          data: { ownerId: id, name: businessName },
          select: { id: true, name: true },
        });
        return toUser({ ...row, businesses: [created] });
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(EMAIL_TAKEN);
      throw error;
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }

  /** Deletes the user; their businesses, progress and preferences go with them (cascade). */
  async delete(id: string): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }

  /** Everything stored about the user, for "Download my data". Never the password hash. */
  async exportData(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        region: true,
        createdAt: true,
        updatedAt: true,
        businesses: { select: { id: true, name: true, createdAt: true, updatedAt: true } },
        progress: {
          select: { answers: true, currentQuestionId: true, completedAt: true, updatedAt: true },
        },
        preferences: { select: { theme: true, dashboardLayout: true, updatedAt: true } },
      },
    });
  }
}
