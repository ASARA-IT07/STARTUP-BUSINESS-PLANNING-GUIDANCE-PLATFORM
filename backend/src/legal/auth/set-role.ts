// Gives a registered account its Legal role, because nobody may choose one at
// sign-up. Run it in backend, on this PC's database only:
//   npx tsx src/legal/auth/set-role.ts someone@example.com CURATOR
// Roles: OWNER, CURATOR, ADMIN. It takes effect the next time they open a page.
import { PrismaPg } from "@prisma/adapter-pg";
import { loadEnv } from "../../config/env.js";
import { PrismaClient } from "../../generated/prisma/client.js";
import { isRole } from "./current-user.js";

const [email = "", role = ""] = process.argv.slice(2);
const connectionString = loadEnv().DATABASE_URL;
const local = ["127.0.0.1", "localhost", "[::1]"].includes(
  new URL(connectionString).hostname,
);

if (!local) throw new Error("This only changes a database on this PC.");
if (!email || !isRole(role))
  throw new Error("Usage: set-role.ts <email> OWNER|CURATOR|ADMIN");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
try {
  const { count } = await db.user.updateMany({
    where: { email: email.trim().toLowerCase() },
    data: { role },
  });
  if (count === 0) {
    console.error(`No account uses ${email}. Register it first.`);
    process.exitCode = 1;
  } else console.log(`${email} is now ${role}.`);
} finally {
  await db.$disconnect();
}
