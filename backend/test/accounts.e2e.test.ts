import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { startApi } from './api.js';

// Signs up, logs in and calls protected routes through the real app and database.
// Needs the containers: docker compose up -d --wait. Test users are deleted afterwards.
describe('Auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const email = `e2e-auth-${Date.now()}@example.com`;
  const password = 'correct horse battery';
  let token = '';

  beforeAll(async () => {
    // A cheaper hash keeps the tests fast; the real server uses the default cost.
    ({ app } = await startApi({}, [[PasswordHasher, new PasswordHasher({ logN: 10 })]]));
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-auth-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('signs up: 201 with a token, the user (no password hash), a business and preferences', async () => {
    const res = await http()
      .post('/api/auth/signup')
      .send({ fullName: 'Test User', email: email.toUpperCase(), password, businessName: 'Test Co.' })
      .expect(201);

    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email, fullName: 'Test User' }); // email saved in lower case
    expect(res.body.user.passwordHash).toBeUndefined();

    const saved = await prisma.user.findUnique({
      where: { email },
      include: { business: true, preferences: true },
    });
    expect(saved?.passwordHash).not.toContain(password);
    expect(saved?.business?.name).toBe('Test Co.');
    expect(saved?.preferences?.theme).toBe('default');
  });

  it('refuses a second account with the same email: 409', () =>
    http().post('/api/auth/signup').send({ fullName: 'Someone', email, password }).expect(409));

  it('refuses a bad sign-up body: 400', () =>
    http().post('/api/auth/signup').send({ fullName: '', email: 'not-an-email', password: 'short' }).expect(400));

  it('answers a wrong password and an unknown email the same way: 401', async () => {
    const wrongPassword = await http().post('/api/auth/login').send({ email, password: 'nope-nope' }).expect(401);
    const unknownEmail = await http()
      .post('/api/auth/login')
      .send({ email: 'e2e-auth-nobody@example.com', password })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('logs in: 200 with a token', async () => {
    const res = await http().post('/api/auth/login').send({ email, password }).expect(200);
    token = res.body.accessToken;
    expect(token).toEqual(expect.any(String));
  });

  it('GET /me returns the signed-in user with a token, 401 without', async () => {
    const res = await http().get('/api/me').set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body).toMatchObject({ email, fullName: 'Test User' });

    await http().get('/api/me').expect(401);
    await http().get('/api/me').set('Authorization', 'Bearer not-a-real-token').expect(401);
  });

  it('logs out: 204 with a token', () =>
    http().post('/api/auth/logout').set('Authorization', `Bearer ${token}`).expect(204));
});
