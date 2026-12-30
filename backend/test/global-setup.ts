import { execSync } from "node:child_process";
import pg from "pg";
import { loadEnv } from "../src/config/env.js";

// Databases only the tests use. They are rebuilt on every run. The API tests
// have their own, so what they create does not change the seed test's counts.
const DATABASES = ["legal_test", "legal_test_api"] as const;

export function testDatabaseUrl(
  name: (typeof DATABASES)[number] = "legal_test",
): string {
  const url = new URL(loadEnv().DATABASE_URL);
  url.pathname = `/${name}`;
  return url.href;
}

export default async function setup() {
  const admin = new pg.Client({ connectionString: loadEnv().DATABASE_URL });
  await admin.connect();
  for (const name of DATABASES) {
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${name}`);
    execSync("npx prisma migrate deploy", {
      env: { ...process.env, DATABASE_URL: testDatabaseUrl(name) },
      stdio: "pipe",
    });
  }
  await admin.end();
}
