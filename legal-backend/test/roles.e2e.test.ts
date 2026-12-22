import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AuthProvider } from "../src/legal/auth/auth.provider.js";
import type { CurrentUser } from "../src/legal/auth/current-user.js";
import { startApi, type Api } from "./api.js";
import { testClient } from "./database.js";

// The three roles of the SRS 2.3 (OWNER, CURATOR, ADMIN) and nothing else.
// Needs the containers: docker compose up -d --wait
let api: Api;
let odd: Api;
let signedIn: CurrentUser | null = null;
const db = testClient("legal_test_api");
beforeAll(async () => {
  api = await startApi();
  // A sign-in that says whatever the test needs, to try roles Legal must refuse.
  odd = await startApi({}, [
    [AuthProvider, { authenticate: () => Promise.resolve(signedIn) }],
  ]);
});
afterAll(async () => {
  await api.app.close();
  await odd.app.close();
  await db.$disconnect();
});

const publishNow = { effectiveFrom: "2026-01-01", previous: "Superseded" };
const submit = (versionId: string, token = api.curator) =>
  api.call("post", `/curator/versions/${versionId}/submit`, token).expect(204);
const review = (versionId: string, action: string, token: string) =>
  api.call("post", `/review/versions/${versionId}/${action}`, token);

describe("curator", () => {
  it("can never approve, return, start, publish or archive", async () => {
    const { versionId } = await api.draft("Curator only (fictional)");
    await submit(versionId);
    for (const action of ["start", "approve", "publish", "archive"])
      await review(versionId, action, api.curator).expect(403);
    await review(versionId, "return", api.curator)
      .send({ comment: "no" })
      .expect(403);
    await api.call("get", "/review/queue", api.curator).expect(403);
    await api.call("get", "/review/audit", api.curator).expect(403);
  });
});

describe("administrator", () => {
  it("reviews, approves and publishes", async () => {
    const { sourceId, versionId } = await api.draft("Admin flow (fictional)");
    await submit(versionId);
    await review(versionId, "start", api.admin).expect(204);
    await review(versionId, "approve", api.admin).expect(204);
    await review(versionId, "publish", api.admin).send(publishNow).expect(204);
    const found = await api.call(
      "get",
      `/curator/sources/${sourceId}`,
      api.curator,
    );
    const [version] = (found.body as { versions: { status: string }[] })
      .versions;
    expect(version.status).toBe("Published");
    const log = await api.call("get", "/review/audit", api.admin).expect(200);
    expect(
      (log.body as { entityId: string; role: string }[]).some(
        (e) => e.entityId === versionId && e.role === "ADMIN",
      ),
    ).toBe(true);
  });

  it("cannot reach owners' routes or private evidence", async () => {
    const own = "/businesses/demo-biz-a";
    for (const path of [
      "/businesses",
      own,
      `${own}/checklist`,
      `${own}/evidence`,
      `${own}/actions`,
      `${own}/deadlines`,
      `${own}/conversations`,
    ])
      await api.call("get", path, api.admin).expect(403);
    await api.call("post", `${own}/questions`, api.admin).expect(403);
  });
});

describe("a user who is both curator and administrator", () => {
  it("cannot approve their own work: refused by the server and the database", async () => {
    const both = "dev-curator-admin";
    const { versionId } = await api.draft("Both roles (fictional)", both);
    await submit(versionId, both);
    await review(versionId, "approve", both).expect(403);
    await review(versionId, "publish", both).send(publishNow).expect(403);
    await review(versionId, "return", both).send({ comment: "no" }).expect(403);
    await review(versionId, "start", api.admin).expect(204);
    const refused = await review(versionId, "approve", both).expect(403);
    expect((refused.body as { message: string }).message).toBe(
      "You submitted this, so someone else must review it.",
    );
    // The database says no as well, even without the server.
    await expect(
      db.sourceVersion.update({
        where: { id: versionId },
        data: { reviewedBy: "demo-both" },
      }),
    ).rejects.toThrow(/SourceVersion_no_self_review/);
    await review(versionId, "approve", api.admin).expect(204);
  });
});

describe("no sign-in, and roles that no longer exist", () => {
  it("answers 401 without a token, with a wrong token and with old tokens", async () => {
    const path = "/businesses/demo-biz-a/checklist";
    await api.call("get", path, "").expect(401);
    for (const token of [
      "made-up",
      "dev-reviewer",
      "dev-compliance",
      "dev-curator-reviewer",
    ])
      await api.call("get", path, token).expect(401);
  });

  it("has no COMPLIANCE_REVIEWER or REVIEWER in the database or the API", async () => {
    const values = await db.$queryRaw<{ role: string }[]>`
      SELECT unnest(enum_range(NULL::"Role"))::text AS role`;
    expect(values.map((v) => v.role)).toEqual(["OWNER", "CURATOR", "ADMIN"]);
    const document = SwaggerModule.createDocument(
      api.app,
      new DocumentBuilder().build(),
    );
    const text = JSON.stringify(document);
    expect(text).not.toMatch(/COMPLIANCE|REVIEWER/);
    expect(Object.keys(document.paths).join()).not.toMatch(/evidence-review/);
    await api.call("get", "/review/evidence", api.admin).expect(404);
  });

  it("refuses a sign-in whose roles Legal does not know", async () => {
    signedIn = { userId: "x", roles: ["REVIEWER"] as never };
    await odd.call("get", "/me", "any").expect(403);
    signedIn = { userId: "x", roles: [] };
    await odd.call("get", "/me", "any").expect(403);
    signedIn = { userId: "x", roles: ["COMPLIANCE_REVIEWER"] as never };
    await odd.call("get", "/review/queue", "any").expect(403);
    // A known role next to an unknown one: only the known one counts.
    signedIn = { userId: "x", roles: ["OWNER", "GUEST"] as never };
    const me = await odd.call("get", "/me", "any").expect(200);
    expect(me.body).toEqual({ userId: "x", roles: ["OWNER"] });
    signedIn = null;
    await odd.call("get", "/me", "any").expect(401);
  });
});
