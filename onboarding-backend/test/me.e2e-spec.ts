import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

// The signed-in user's account: profile, export and delete, through the real app and database.
// Needs the local database running (see README). Test users are deleted afterwards.
describe('Account /me (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();

  const http = () => request(app.getHttpServer());
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function signedInUser(name: string) {
    const user = await prisma.user.create({
      data: {
        email: `e2e-me-${name}-${stamp}@example.com`,
        passwordHash: 'secret-hash-must-never-be-exported',
        fullName: name,
        businesses: { create: { name: '' } },
        preferences: { create: {} },
      },
    });
    const { accessToken } = await app.get(TokenService).issue(user.id);
    return { user, token: accessToken };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-me-' } } });
    await app.close();
  });

  it('GET /me includes the business id and name', async () => {
    const { user, token } = await signedInUser('nimal');
    const res = await http().get('/me').set(as(token)).expect(200);
    expect(res.body).toMatchObject({ id: user.id, fullName: 'nimal', business: { id: expect.any(String), name: '' } });
    expect(res.body.passwordHash).toBeUndefined();
  });

  it('PATCH /me updates the profile and business name; empty phone clears it', async () => {
    const { token } = await signedInUser('amara');
    const newEmail = `e2e-me-amara-new-${stamp}@example.com`;

    const res = await http()
      .patch('/me')
      .set(as(token))
      .send({ fullName: 'Amara Silva', email: newEmail.toUpperCase(), businessName: 'Amara Bakes', phone: '+94 77 123 4567', region: 'Kandy' })
      .expect(200);
    expect(res.body).toMatchObject({
      fullName: 'Amara Silva',
      email: newEmail, // saved in lower case
      phone: '+94 77 123 4567',
      region: 'Kandy',
      business: { name: 'Amara Bakes' },
    });

    const cleared = await http().patch('/me').set(as(token)).send({ phone: '' }).expect(200);
    expect(cleared.body.phone).toBeNull();
    expect(cleared.body.region).toBe('Kandy'); // untouched
  });

  it("refuses another user's email (409) and bad bodies (400)", async () => {
    const { user: taken } = await signedInUser('ruwan');
    const { token } = await signedInUser('dilani');

    await http().patch('/me').set(as(token)).send({ email: taken.email }).expect(409);
    await http().patch('/me').set(as(token)).send({}).expect(400);
    await http().patch('/me').set(as(token)).send({ fullName: '' }).expect(400);
    await http().patch('/me').set(as(token)).send({ email: 'not-an-email' }).expect(400);
    await http().patch('/me').set(as(token)).send({ passwordHash: 'x' }).expect(400); // unknown field
  });

  it('GET /me/export has the profile, business, progress and preferences, never the password hash', async () => {
    const { token } = await signedInUser('saman');
    await http().put('/onboarding/progress').set(as(token)).send({ answers: { journey: 'idea' }, currentId: 'sell' });

    const res = await http().get('/me/export').set(as(token)).expect(200);
    expect(res.body).toMatchObject({
      fullName: 'saman',
      businesses: [expect.objectContaining({ name: '' })],
      progress: { answers: { journey: 'idea' }, currentQuestionId: 'sell' },
      preferences: { theme: 'default' },
    });
    expect(JSON.stringify(res.body)).not.toContain('secret-hash');
  });

  it('DELETE /me removes the account and everything with it; the token then stops working', async () => {
    const { user, token } = await signedInUser('kamal');
    await http().put('/onboarding/progress').set(as(token)).send({ answers: {}, currentId: 'journey' });

    await http().delete('/me').set(as(token)).expect(204);

    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await prisma.business.count({ where: { ownerId: user.id } })).toBe(0);
    expect(await prisma.onboardingProgress.findUnique({ where: { userId: user.id } })).toBeNull();
    await http().get('/me').set(as(token)).expect(401);
  });
});
