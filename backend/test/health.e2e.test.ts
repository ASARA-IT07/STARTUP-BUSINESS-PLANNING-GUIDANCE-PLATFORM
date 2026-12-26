import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { setUpApp } from "../src/app.setup.js";
import { ENV } from "../src/config/config.module.js";
import { loadEnv, type Env } from "../src/config/env.js";
import { testDatabaseUrl } from "./global-setup.js";

// Needs the containers: docker compose up -d --wait
let app: INestApplication;

async function start(overrides: Partial<Env> = {}) {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue({
      ...loadEnv(),
      // Never your own database: the server checks reminders as it starts.
      DATABASE_URL: testDatabaseUrl("legal_test_api"),
      ...overrides,
    })
    .compile();
  app = module.createNestApplication();
  setUpApp(app);
  await app.init();
  return request(app.getHttpServer());
}

afterEach(() => app.close());

describe("GET /health", () => {
  it("reports the database and Redis as up", async () => {
    const http = await start();
    const response = await http.get("/health").expect(200);
    expect(response.body).toEqual({
      status: "ok",
      database: "up",
      redis: "up",
    });
  });

  it("answers 503 and says which one is down", async () => {
    const http = await start({ REDIS_URL: "redis://127.0.0.1:1" });
    const response = await http.get("/health").expect(503);
    expect(response.body).toEqual({
      status: "error",
      database: "up",
      redis: "down",
    });
  });

  it("is listed in the API description", async () => {
    const http = await start();
    const response = await http.get("/api/docs-json").expect(200);
    expect(Object.keys(response.body.paths)).toContain("/health");
  });
});
