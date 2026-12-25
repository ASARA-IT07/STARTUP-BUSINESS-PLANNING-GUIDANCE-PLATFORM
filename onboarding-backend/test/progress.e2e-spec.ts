import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

// Questionnaire progress through the real app and database.
// Needs the local database running (see README). Test users are deleted afterwards.
describe('Onboarding progress (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let alice = '';
  let bob = '';

  const http = () => request(app.getHttpServer());
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  // Makes a user straight in the database and signs them in, without the throttled sign-up route.
  async function signedInUser(name: string): Promise<string> {
    const user = await prisma.user.create({
      data: {
        email: `e2e-progress-${name}-${Date.now()}@example.com`,
        passwordHash: 'not-used-in-this-test',
        fullName: name,
      },
    });
    const { accessToken } = await app.get(TokenService).issue(user.id);
    return accessToken;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    alice = await signedInUser('alice');
    bob = await signedInUser('bob');
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-progress-' } } });
    await app.close();
  });

  const someAnswers = {
    journey: 'idea',
    sell: 'physical',
    physicalSource: 'make',
    channel: ['online', 'market'],
  };

  it('needs a sign-in token: 401', async () => {
    await http().get('/onboarding/progress').expect(401);
    await http().put('/onboarding/progress').send({ answers: {}, currentId: 'journey' }).expect(401);
  });

  it('is 404 before anything is saved', () =>
    http().get('/onboarding/progress').set(as(alice)).expect(404));

  it('saves and reads back the answers and current question', async () => {
    const saved = await http()
      .put('/onboarding/progress')
      .set(as(alice))
      .send({ answers: someAnswers, currentId: 'channel' })
      .expect(200);
    expect(saved.body).toMatchObject({ answers: someAnswers, currentId: 'channel', completed: false });

    const read = await http().get('/onboarding/progress').set(as(alice)).expect(200);
    expect(read.body).toMatchObject({ answers: someAnswers, currentId: 'channel', completed: false });
  });

  it('marks it completed, keeps the first finish time, and clears it when saved unfinished', async () => {
    const first = await http()
      .put('/onboarding/progress')
      .set(as(alice))
      .send({ answers: someAnswers, currentId: 'worries', completed: true })
      .expect(200);
    expect(first.body.completed).toBe(true);
    expect(first.body.completedAt).toEqual(expect.any(String));

    const again = await http()
      .put('/onboarding/progress')
      .set(as(alice))
      .send({ answers: someAnswers, currentId: 'worries', completed: true })
      .expect(200);
    expect(again.body.completedAt).toBe(first.body.completedAt);

    // The Review page's "edit answers" saves without `completed`.
    const edited = await http()
      .put('/onboarding/progress')
      .set(as(alice))
      .send({ answers: someAnswers, currentId: 'sell' })
      .expect(200);
    expect(edited.body).toMatchObject({ completed: false, completedAt: null });
  });

  it("never shows one user another user's progress", async () => {
    await http().get('/onboarding/progress').set(as(bob)).expect(404);

    await http()
      .put('/onboarding/progress')
      .set(as(bob))
      .send({ answers: { journey: 'running' }, currentId: 'sell' })
      .expect(200);
    const alices = await http().get('/onboarding/progress').set(as(alice)).expect(200);
    expect(alices.body.answers).toEqual(someAnswers);
  });

  it('refuses a bad body: 400', async () => {
    const bad = [
      { answers: {}, currentId: 'not a valid id!' },
      { answers: { 'bad key': 'x' }, currentId: 'journey' },
      { answers: { journey: 'x'.repeat(501) }, currentId: 'journey' },
      { answers: { journey: 42 }, currentId: 'journey' },
      { currentId: 'journey' },
    ];
    for (const body of bad) {
      await http().put('/onboarding/progress').set(as(alice)).send(body).expect(400);
    }
  });
});
