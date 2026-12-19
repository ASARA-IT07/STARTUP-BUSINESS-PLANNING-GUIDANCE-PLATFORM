import { execSync } from "node:child_process";
import pg from "pg";
import { loadEnv } from "../src/config/env.js";

// A database only the tests use. It is rebuilt on every run.
const TEST_DATABASE = "legal_test";

export function testDatabaseUrl(): string {
  const url = new URL(loadEnv().DATABASE_URL);
  url.pathname = `/${TEST_DATABASE}`;
  return url.href;
}

export default async function setup() {
  const admin = new pg.Client({ connectionString: loadEnv().DATABASE_URL });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${TEST_DATABASE}`);
  await admin.end();
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: "pipe",
  });
}
