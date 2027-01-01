import {
  JwtSigner,
  PasswordHasher,
  TokenService,
} from "@nestjs/authentication";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ENV } from "../src/config/config.module.js";
import type { Env } from "../src/config/env.js";
import { PrismaService } from "../src/database/prisma.service.js";
import type { User } from "../src/users/users.repository.js";
import { startApi, type Api } from "./api.js";

// Real accounts on Legal's routes, and what one user can see of another.
// Needs the containers: docker compose up -d --wait
let dev: Api;
let platform: Api;
let db: PrismaService;

interface Account {
  token: string;
  user: User;
  businessId: string;
}
let nimal: Account;
let amara: Account;

const stamp = Date.now();
const signUpBody = (name: string) => ({
  fullName: name,
  email: `platform-${name}-${stamp}@example.com`,
  password: "correct horse battery",
  businessName: `${name} Co.`,
});

async function signUp(name: string, extra: object = {}): Promise<Account> {
  const response = await request(platform.app.getHttpServer())
    .post("/api/auth/signup")
    .send({ ...signUpBody(name), ...extra })
    .expect(201);
  const { accessToken, user } = response.body as {
    accessToken: string;
    user: User;
  };
  return { token: accessToken, user, businessId: user.business!.id };
}

const me = (api: Api, token: string) =>
  request(api.app.getHttpServer())
    .get("/api/me")
    .set("Authorization", `Bearer ${token}`);

beforeAll(async () => {
  const cheapHash: [object, unknown] = [
    PasswordHasher,
    new PasswordHasher({ logN: 10 }),
  ];
  dev = await startApi();
  platform = await startApi({ AUTH_MODE: "platform" }, [cheapHash]);
  db = platform.app.get(PrismaService);
  nimal = await signUp("nimal");
  amara = await signUp("amara");
});
afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: "platform-" } } });
  await dev.app.close();
  await platform.app.close();
});

describe("a real account on Legal's routes", () => {
  it("is an OWNER with its own id, in both sign-in modes", async () => {
    for (const api of [platform, dev]) {
      const found = await api.call("get", "/me", nimal.token).expect(200);
      expect(found.body).toEqual({ userId: nimal.user.id, roles: ["OWNER"] });
    }
  });

  it("sees only its own business", async () => {
    const list = async ({ token }: Account) =>
      (
        (await platform.call("get", "/businesses", token).expect(200)).body as {
          businessId: string;
          name: string;
        }[]
      ).map((b) => [b.businessId, b.name]);
    expect(await list(nimal)).toEqual([[nimal.businessId, "nimal Co."]]);
    expect(await list(amara)).toEqual([[amara.businessId, "amara Co."]]);
  });

  it("opens its own business's records and nobody else's", async () => {
    for (const part of [
      "",
      "/checklist",
      "/evidence",
      "/actions",
      "/deadlines",
      "/conversations",
    ]) {
      const path = `/businesses/${nimal.businessId}${part}`;
      for (const api of [platform, dev]) {
        await api.call("get", path, nimal.token).expect(200);
        await api.call("get", path, amara.token).expect(403);
      }
      await dev.call("get", path, "dev-owner").expect(403);
    }
    await dev.call("get", "/businesses/demo-biz-a", nimal.token).expect(403);
  });

  it("is told a requirement is unknown, not that it does not apply", async () => {
    const draft = await dev.draft("Unknown facts (fictional)");
    const title = `Unknown facts ${stamp} (fictional)`;
    await dev.requirement(draft, {
      title,
      applicabilityRule: {
        allOf: [{ fact: "businessType", equals: "Food retail" }],
      },
    });
    await dev.publish(draft.versionId);
    const entries = (
      await platform
        .call("get", `/businesses/${nimal.businessId}/checklist`, nimal.token)
        .expect(200)
    ).body as {
      item: { applicability: string };
      requirement: { title: string };
    }[];
    const entry = entries.find((e) => e.requirement.title === title);
    expect(entry?.item.applicability).toBe("unknown");
  });
});

describe("the business details Legal reads", () => {
  it("come from the account and the questionnaire, and change with them", async () => {
    const owner = await signUp("details");
    const read = async () =>
      (
        (await platform.call("get", "/businesses", owner.token).expect(200))
          .body as object[]
      )[0];
    expect(await read()).toMatchObject({
      name: "details Co.",
      type: null,
      stage: null,
      location: null,
    });
    await db.user.update({
      where: { id: owner.user.id },
      data: {
        region: "Kandy",
        progress: {
          create: {
            answers: { journey: "planning", sell: "food", team: "solo" },
            currentQuestionId: "team",
          },
        },
      },
    });
    expect(await read()).toMatchObject({
      type: "Food retail",
      stage: "Starting",
      location: "Kandy",
      classification: { handlesFood: true, employeeCount: 0 },
    });
  });
});

describe("roles", () => {
  it("cannot be chosen at sign-up or changed in the profile", async () => {
    const sly = await signUp("sly", { role: "ADMIN" });
    expect(sly.user.role).toBe("OWNER");
    await request(platform.app.getHttpServer())
      .patch("/api/me")
      .set("Authorization", `Bearer ${sly.token}`)
      .send({ role: "ADMIN" })
      .expect(400);
    await platform.call("get", "/review/queue", sly.token).expect(403);
  });

  it("take effect at once when changed in the database", async () => {
    const kamal = await signUp("kamal");
    await db.user.update({
      where: { id: kamal.user.id },
      data: { role: "ADMIN" },
    });
    await platform.call("get", "/review/queue", kamal.token).expect(200);
    await platform.call("get", "/businesses", kamal.token).expect(403);
    await platform
      .call("get", `/businesses/${kamal.businessId}/evidence`, kamal.token)
      .expect(403);
  });
});

describe("the audit log", () => {
  it("names staff with real accounts, but not owners", async () => {
    const staff = await signUp("staff");
    await db.user.update({
      where: { id: staff.user.id },
      data: { role: "ADMIN" },
    });
    const entry = { action: "Looked", entityId: "x", label: "x", isDemo: true };
    await db.auditEntry.createMany({
      data: [
        {
          ...entry,
          actorId: staff.user.id,
          role: "ADMIN",
          entityType: "source_version",
        },
        {
          ...entry,
          actorId: nimal.user.id,
          role: "OWNER",
          entityType: "evidence",
        },
      ],
    });
    const log = (
      await platform.call("get", "/review/audit", staff.token).expect(200)
    ).body as { actorId: string; actorName: string | null }[];
    const nameOf = ({ user }: Account) =>
      log.find((row) => row.actorId === user.id)?.actorName;
    expect(nameOf(staff)).toBe("staff");
    expect(nameOf(nimal)).toBeNull();
  });
});

describe("tokens", () => {
  it("refuses test tokens outside Legal, and everywhere in platform mode", async () => {
    await me(dev, "dev-owner").expect(401);
    await me(platform, "dev-owner").expect(401);
    await platform.call("get", "/me", "dev-owner").expect(401);
    await dev.call("get", "/me", "dev-owner").expect(200);
  });

  it("refuses a forged, an expired and a deleted account's token", async () => {
    const sub = nimal.user.id;
    const forged = await new JwtSigner({
      key: "somebody-elses-secret-somebody-elses-secret",
      ttl: "1h",
    }).sign({ sub });
    const expired = await new JwtSigner({
      key: platform.app.get<Env>(ENV).JWT_SECRET,
      ttl: "1h",
      now: () => Date.now() - 2 * 60 * 60 * 1000,
    }).sign({ sub });
    const gone = await signUp("gone");
    await db.user.delete({ where: { id: gone.user.id } });
    for (const token of [forged, expired, gone.token]) {
      await platform.call("get", "/me", token).expect(401);
      await me(platform, token).expect(401);
    }
    // The same kind of token, still good, to show the test itself is right.
    const good = await platform.app.get(TokenService).issue(sub);
    await platform.call("get", "/me", good.accessToken).expect(200);
  });
});

describe("one business per user", () => {
  it("is enforced by the database", async () => {
    await expect(
      db.business.create({ data: { ownerId: nimal.user.id, name: "Second" } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});
