import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { Preferences, PreferencesBody } from './me.schemas.js';

const json = (value: object | null) => (value === null ? Prisma.DbNull : value);

@Injectable()
export class PreferencesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(userId: string): Promise<Preferences> {
    const row = await this.prisma.userPreferences.findUnique({
      where: { userId },
      select: { theme: true, dashboardLayout: true },
    });
    return toPreferences(row);
  }

  async update(userId: string, body: PreferencesBody): Promise<Preferences> {
    const data: Prisma.UserPreferencesUpdateInput = {};
    if (body.theme !== undefined) data.theme = json(body.theme);
    if (body.dashboardLayout !== undefined) data.dashboardLayout = json(body.dashboardLayout);

    const row = await this.prisma.userPreferences.upsert({
      where: { userId },
      create: { userId, theme: data.theme, dashboardLayout: data.dashboardLayout },
      update: data,
      select: { theme: true, dashboardLayout: true },
    });
    return toPreferences(row);
  }
}

function toPreferences(row: { theme: unknown; dashboardLayout: unknown } | null): Preferences {
  return {
    theme: (row?.theme ?? null) as Preferences['theme'],
    dashboardLayout: (row?.dashboardLayout ?? null) as Preferences['dashboardLayout'],
  };
}
