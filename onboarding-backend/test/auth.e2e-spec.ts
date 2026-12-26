import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

// Signs up, logs in and calls protected routes through the real app and database.
// Needs the local database running (see README). Test users are deleted afterwards.
describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const email = `e2e-auth-${Date.now()}@example.com`;
  const password = 'correct horse battery';
  let token = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // A cheaper hash keeps the tests fast; the real server uses the default cost.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-auth-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('signs up: 201 with a token, the user (no password hash), a business and preferences', async () => {
    const res = await http()
      .post('/auth/signup')
      .send({ fullName: 'Test User', email: email.toUpperCase(), password, businessName: 'Test Co.' })
      .expect(201);

    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email, fullName: 'Test User' }); // email saved in lower case
    expect(res.body.user.passwordHash).toBeUndefined();

    const saved = await prisma.user.findUnique({
      where: { email },
      include: { businesses: true, preferences: true },
    });
    expect(saved?.passwordHash).not.toContain(password);
    expect(saved?.businesses.map((b) => b.name)).toEqual(['Test Co.']);
    expect(saved?.preferences?.theme).toBe('default');
  });

  it('refuses a second account with the same email: 409', () =>
    http().post('/auth/signup').send({ fullName: 'Someone', email, password }).expect(409));

  it('refuses a bad sign-up body: 400', () =>
    http().post('/auth/signup').send({ fullName: '', email: 'not-an-email', password: 'short' }).expect(400));

  it('answers a wrong password and an unknown email the same way: 401', async () => {
    const wrongPassword = await http().post('/auth/login').send({ email, password: 'nope-nope' }).expect(401);
    const unknownEmail = await http()
      .post('/auth/login')
      .send({ email: 'e2e-auth-nobody@example.com', password })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('logs in: 200 with a token', async () => {
    const res = await http().post('/auth/login').send({ email, password }).expect(200);
    token = res.body.accessToken;
    expect(token).toEqual(expect.any(String));
  });

  it('GET /me returns the signed-in user with a token, 401 without', async () => {
    const res = await http().get('/me').set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body).toMatchObject({ email, fullName: 'Test User' });

    await http().get('/me').expect(401);
    await http().get('/me').set('Authorization', 'Bearer not-a-real-token').expect(401);
  });

  it('logs out: 204 with a token', () =>
    http().post('/auth/logout').set('Authorization', `Bearer ${token}`).expect(204));
});
