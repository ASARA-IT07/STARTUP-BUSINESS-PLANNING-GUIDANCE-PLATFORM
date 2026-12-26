// Adds the demo account the frontend advertises (frontend/src/lib/onboarding/account.ts):
//   kasun@gmail.com / asara1234, business "Willow & Co."
// Run with "npm run db:seed". Safe to run again: it updates the account instead of duplicating it.
// Local development only: it refuses to run against a database that isn't on this PC.
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const DEMO = {
  email: 'kasun@gmail.com',
  password: 'asara1234',
  fullName: 'Kasun Perera',
  businessName: 'Willow & Co.',
  region: 'Sri Lanka',
};

const url = process.env.DATABASE_URL ?? '';
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  throw new Error('db:seed only runs against a local database (127.0.0.1 or localhost).');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const passwordHash = await new PasswordHasher().hash(DEMO.password);

const user = await prisma.user.upsert({
  where: { email: DEMO.email },
  create: {
    email: DEMO.email,
    passwordHash,
    fullName: DEMO.fullName,
    region: DEMO.region,
    businesses: { create: { name: DEMO.businessName } },
    preferences: { create: {} },
  },
  update: { passwordHash, fullName: DEMO.fullName, region: DEMO.region },
});

console.log(`Demo account ready: ${user.email} / ${DEMO.password}`);
await prisma.$disconnect();
