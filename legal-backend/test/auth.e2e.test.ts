import "reflect-metadata";
import { Controller, Get, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { setUpApp } from "../src/app.setup.js";
import { ENV } from "../src/config/config.module.js";
import { loadEnv } from "../src/config/env.js";
import { Roles } from "../src/legal/auth/decorators.js";
import { testDatabaseUrl } from "./global-setup.js";

// Needs the containers: docker compose up -d --wait

// Exists only in this test. It stands for a private, business-owned address
// (evidence arrives in B6) to show the checks apply to any new endpoint.
@Controller("test/businesses/:businessId/evidence")
class ProbeController {
  @Get()
  @Roles("OWNER")
  list() {
    return [];
  }
}

let app: INestApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProbeController],
  })
    // Never your own database: the server checks reminders as it starts.
    .overrideProvider(ENV)
    .useValue({
      ...loadEnv(),
      DATABASE_URL: testDatabaseUrl("legal_test_api"),
    })
    .compile();
  app = module.createNestApplication();
  setUpApp(app);
  await app.init();
});

afterAll(() => app.close());

function get(path: string, token?: string) {
  const call = request(app.getHttpServer()).get(`/api/legal${path}`);
  return token ? call.set("Authorization", `Bearer ${token}`) : call;
}

const probe = "/test/businesses/demo-biz-a/evidence";

describe("sign-in", () => {
  it("lets only the frontend's address call from a browser", async () => {
    const from = (origin: string) =>
      request(app.getHttpServer()).options("/api/legal/me").set({
        Origin: origin,
        "Access-Control-Request-Method": "GET",
      });
    const ours = await from("http://localhost:3000");
    expect(ours.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );
    const other = await from("http://evil.example");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("answers 401 without a token or with an unknown one", async () => {
    await get("/me").expect(401);
    await get("/me", "someone").expect(401);
    await get("/businesses").expect(401);
    await get(probe).expect(401);
  });

  it("returns the signed-in user", async () => {
    const response = await get("/me", "dev-curator").expect(200);
    expect(response.body).toEqual({
      userId: "demo-curator",
      roles: ["CURATOR"],
    });
  });
});

describe("roles", () => {
  it.each(["dev-curator", "dev-reviewer", "dev-compliance"])(
    "%s cannot use owner addresses or reach evidence",
    async (token) => {
      await get("/businesses", token).expect(403);
      await get("/businesses/demo-biz-a", token).expect(403);
      await get(probe, token).expect(403);
    },
  );
});

describe("business ownership", () => {
  it("lists only your own businesses", async () => {
    const ids = async (token: string) => {
      const response = await get("/businesses", token).expect(200);
      return (response.body as { businessId: string }[]).map(
        (b) => b.businessId,
      );
    };
    expect(await ids("dev-owner")).toEqual(["demo-biz-a", "demo-biz-b"]);
    expect(await ids("dev-other-owner")).toEqual(["demo-biz-c"]);
  });

  it("opens your own business", async () => {
    await get("/businesses/demo-biz-a", "dev-owner").expect(200);
    await get(probe, "dev-owner").expect(200);
  });

  it("answers 403 the same way for another's and a missing business", async () => {
    const other = await get("/businesses/demo-biz-c", "dev-owner").expect(403);
    const missing = await get("/businesses/nope", "dev-owner").expect(403);
    expect(missing.body).toEqual(other.body);
    await get(probe, "dev-other-owner").expect(403);
  });
});
