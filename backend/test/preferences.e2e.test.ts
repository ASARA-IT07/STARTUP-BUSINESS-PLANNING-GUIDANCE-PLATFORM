import type { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { startApi } from './api.js';

describe('Preferences /me/preferences (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const stamp = Date.now();

  const http = () => request(app.getHttpServer());
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  const layout = { order: ['stats', 'profile', 'tasks', 'plan', 'answers'], hidden: ['answers'], sizes: { stats: 'narrow' } };

  async function signedInUser(name: string, withPreferences = true) {
    const user = await prisma.user.create({
      data: {
        email: `e2e-prefs-${name}-${stamp}@example.com`,
        passwordHash: 'not-used',
        fullName: name,
        business: { create: { name: '' } },
        ...(withPreferences ? { preferences: { create: {} } } : {}),
      },
    });
    const { accessToken } = await app.get(TokenService).issue(user.id);
    return { user, token: accessToken };
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-prefs-' } } });
    await app.close();
  });

  it('starts with the default colours and layout', async () => {
    const { token } = await signedInUser('new');
    const res = await http().get('/api/me/preferences').set(as(token)).expect(200);
    expect(res.body).toEqual({ theme: null, dashboardLayout: null });
  });

  it('saves colours and layout separately, and null puts the default back', async () => {
    const { token } = await signedInUser('saves');

    await http().patch('/api/me/preferences').set(as(token)).send({ theme: { brand: '#1A4B8C', accent: null } }).expect(200);
    const both = await http().patch('/api/me/preferences').set(as(token)).send({ dashboardLayout: layout }).expect(200);
    expect(both.body).toEqual({ theme: { brand: '#1a4b8c', accent: null }, dashboardLayout: layout });

    const cleared = await http().patch('/api/me/preferences').set(as(token)).send({ theme: null }).expect(200);
    expect(cleared.body).toEqual({ theme: null, dashboardLayout: layout });
    const read = await http().get('/api/me/preferences').set(as(token)).expect(200);
    expect(read.body).toEqual(cleared.body);
  });

  it('works for an account that has no preferences row yet', async () => {
    const { token } = await signedInUser('norow', false);
    await http().get('/api/me/preferences').set(as(token)).expect(200, { theme: null, dashboardLayout: null });
    await http().patch('/api/me/preferences').set(as(token)).send({ theme: { brand: '#ffd400', accent: '#e91e63' } }).expect(200);
  });

  it('refuses bad colours, unknown fields, bad layouts and empty bodies', async () => {
    const { token } = await signedInUser('bad');
    const bad = [
      { theme: { brand: 'green', accent: null } },
      { theme: { brand: '#335e48' } },
      { theme: { brand: '#335e48', accent: null, extra: 1 } },
      { colour: '#335e48' },
      { dashboardLayout: { order: ['<script>'], hidden: [], sizes: {} } },
      { dashboardLayout: { ...layout, sizes: { stats: 'huge' } } },
      { dashboardLayout: { ...layout, order: Array.from({ length: 31 }, (_, i) => `b${i}`) } },
      {},
    ];
    for (const body of bad) {
      await http().patch('/api/me/preferences').set(as(token)).send(body).expect(400);
    }
  });

  it('keeps each user to their own preferences', async () => {
    const a = await signedInUser('alice');
    const b = await signedInUser('bob');
    await http().patch('/api/me/preferences').set(as(a.token)).send({ theme: { brand: '#e91e63', accent: null } }).expect(200);
    await http().get('/api/me/preferences').set(as(b.token)).expect(200, { theme: null, dashboardLayout: null });
  });

  it('needs a sign-in', async () => {
    await http().get('/api/me/preferences').expect(401);
    await http().patch('/api/me/preferences').send({ theme: null }).expect(401);
  });
});
