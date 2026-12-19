// The server for the browser tests (npm run test:e2e:real in legal-frontend).
// It rebuilds the database "legal_e2e" with demo data, then starts the built
// server on it. Your own database and uploaded files are not touched.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import pg from "pg";

const DATABASE = "legal_e2e";
const STORAGE = "storage/e2e";

process.loadEnvFile(".env");
const url = new URL(process.env.DATABASE_URL!);
url.pathname = `/${DATABASE}`;

const admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${DATABASE}`);
await admin.end();
rmSync(STORAGE, { recursive: true, force: true });

// These win over .env, which never replaces a value that is already set.
Object.assign(process.env, {
  DATABASE_URL: url.href,
  AUTH_MODE: "dev",
  // Nothing is sent to a real model.
  LLM_PROVIDER: "demo",
  EVIDENCE_REVIEW: "on",
  FILE_STORAGE_DIR: STORAGE,
  ASSISTANT_PER_MINUTE: "1000",
  ASSISTANT_PER_DAY: "100000",
});

const options = { env: process.env, stdio: "inherit" } as const;
execSync("npx prisma migrate deploy", options);
execSync("npx prisma db seed", options);

// The built server. A variable, because the build has no type declarations.
const server = "../dist/main.js";
await import(server);
