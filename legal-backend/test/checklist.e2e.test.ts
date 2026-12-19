import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seed } from "../prisma/seed.js";
import { sections, startApi, type Api } from "./api.js";
import { testClient } from "./database.js";

// Needs the containers: docker compose up -d --wait
// Demo facts: biz-a handles food; biz-b has not said.
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

interface Entry {
  item: {
    status: string;
    applicability: string;
    reasonText: string;
    completedAt: string | null;
    guidanceUpdated: boolean;
    history: { text: string }[];
  };
  requirement: { id: string; title: string; status: string };
}
const owner = "dev-owner";
const path = (businessId: string, rest = "") =>
  `/businesses/${businessId}/checklist${rest}`;
const list = async (businessId: string) =>
  (await api.call("get", path(businessId), owner).expect(200)).body as Entry[];
const find = async (businessId: string, title: string) =>
  (await list(businessId)).find((e) => e.requirement.title === title);

const food = { allOf: [{ fact: "handlesFood", equals: "yes" }] };
const evidence = [{ description: "Demo certificate", required: true }];

// Publishes one source holding one requirement.
async function publishOne(title: string, changes: object = {}) {
  const source = await api.draft(title);
  await api.requirement(source, { title, ...changes });
  await api.publish(source.versionId);
  return source;
}

async function amend(sourceId: string) {
  const started = await api
    .call("post", `/curator/sources/${sourceId}/versions`, api.curator)
    .expect(201);
  return (started.body as { versionId: string }).versionId;
}

describe("checklist", () => {
  it("shows nothing that is only drafted", async () => {
    const source = await api.draft("Unseen (fictional)");
    await api.requirement(source, { title: "Unseen" });
    expect(await find("demo-biz-a", "Unseen")).toBeUndefined();
  });

  it("decides applicability separately for each business", async () => {
    await publishOne("Food duty", { applicabilityRule: food });
    expect((await find("demo-biz-a", "Food duty"))!.item).toMatchObject({
      applicability: "applies",
      status: "Not started",
    });
    expect((await find("demo-biz-b", "Food duty"))!.item).toMatchObject({
      applicability: "unknown",
      reasonText: "Tell us about: handlesFood.",
    });
  });

  it("does not add the same item twice", async () => {
    await publishOne("Once only");
    await Promise.all([list("demo-biz-a"), list("demo-biz-a")]);
    const entries = (await list("demo-biz-a")).filter(
      (e) => e.requirement.title === "Once only",
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].item.history.map((h) => h.text)).toEqual([
      "Added to your checklist",
    ]);
  });

  it("lets the owner confirm and reopen, for one business only", async () => {
    await publishOne("Confirm me", { evidenceRules: evidence });
    const { requirement } = (await find("demo-biz-a", "Confirm me"))!;
    const call = (action: string) =>
      api.call(
        "post",
        path("demo-biz-a", `/${requirement.id}/${action}`),
        owner,
      );
    const done = (await call("confirm").expect(200)).body as Entry;
    expect(done.item.status).toBe("Completed");
    expect(done.item.completedAt).not.toBeNull();
    await call("confirm").expect(409);
    expect((await find("demo-biz-b", "Confirm me"))!.item.status).toBe(
      "Not started",
    );
    const open = (await call("reopen").expect(200)).body as Entry;
    expect(open.item).toMatchObject({
      status: "Not started",
      completedAt: null,
    });
    const log = await api.call("get", "/review/audit", api.reviewer);
    expect(
      (log.body as { entityId: string; businessId: string }[]).filter(
        (e) => e.entityId === requirement.id,
      ),
    ).toHaveLength(2);
  });

  it("will not confirm one whose applicability is unknown", async () => {
    await publishOne("Unsure", { applicabilityRule: food });
    const { requirement } = (await find("demo-biz-b", "Unsure"))!;
    await api
      .call("post", path("demo-biz-b", `/${requirement.id}/confirm`), owner)
      .expect(409);
  });

  it("needs accepted evidence while review is on", async () => {
    await publishOne("Reviewed duty", { evidenceRules: evidence });
    const { requirement } = (await find("demo-biz-a", "Reviewed duty"))!;
    const reviewed = await startApi({ EVIDENCE_REVIEW: "on" });
    await reviewed
      .call("post", path("demo-biz-a", `/${requirement.id}/confirm`), owner)
      .expect(409);
    await reviewed.app.close();
  });

  it("keeps progress and flags changed wording", async () => {
    const source = await publishOne("Reworded");
    const { requirement } = (await find("demo-biz-a", "Reworded"))!;
    await api
      .call("post", path("demo-biz-a", `/${requirement.id}/confirm`), owner)
      .expect(200);
    const next = await amend(source.sourceId);
    const detail = await api.call(
      "get",
      `/curator/sources/${source.sourceId}`,
      api.curator,
    );
    const { provisions } = detail.body as {
      provisions: { id: string; versionId: string; parentId: string | null }[];
    };
    const [part, section] = provisions
      .filter((p) => p.versionId === next)
      .sort((a) => (a.parentId ? 1 : -1));
    const [newPart, newSection] = sections("Different wording");
    await api
      .call("put", `/curator/versions/${next}/provisions`, api.curator)
      .send([
        { ...newPart, id: part.id },
        { ...newSection, id: section.id, parentId: part.id },
      ])
      .expect(204);
    await api.publish(next);
    const after = (await find("demo-biz-a", "Reworded"))!;
    expect(after.requirement.id).toBe(requirement.id);
    expect(after.item).toMatchObject({
      status: "Completed",
      guidanceUpdated: true,
    });
  });

  it("re-checks a changed condition and records a lost completion", async () => {
    const source = await publishOne("Narrowed");
    const { requirement } = (await find("demo-biz-a", "Narrowed"))!;
    await api
      .call("post", path("demo-biz-a", `/${requirement.id}/confirm`), owner)
      .expect(200);
    const next = await amend(source.sourceId);
    const detail = await api.call(
      "get",
      `/curator/sources/${source.sourceId}`,
      api.curator,
    );
    const draft = (
      detail.body as {
        requirements: {
          id: string;
          versionId: string;
          citations: { provisionId: string }[];
        }[];
      }
    ).requirements.find((r) => r.versionId === next)!;
    await api
      .call(
        "put",
        `/curator/versions/${next}/requirements/${draft.id}`,
        api.curator,
      )
      .send({
        title: "Narrowed",
        category: "Demo",
        explanation: "Now only without food.",
        applicabilityRule: { allOf: [{ fact: "handlesFood", equals: "no" }] },
        evidenceRules: [],
        dateRule: null,
        provisionIds: draft.citations.map((c) => c.provisionId),
      })
      .expect(200);
    await api.publish(next);
    const after = (await find("demo-biz-a", "Narrowed"))!;
    expect(after.item).toMatchObject({
      status: "Not applicable",
      completedAt: null,
    });
    expect(after.item.history.at(-1)!.text).toContain("had been completed");
  });

  it("drops an archived requirement but keeps it readable", async () => {
    const source = await publishOne("Retired");
    const { requirement } = (await find("demo-biz-a", "Retired"))!;
    await api
      .call(
        "post",
        `/review/versions/${source.versionId}/archive`,
        api.reviewer,
      )
      .send({ reason: "Old" })
      .expect(204);
    expect(await find("demo-biz-a", "Retired")).toBeUndefined();
    const entry = await api
      .call("get", path("demo-biz-a", `/${requirement.id}`), owner)
      .expect(200);
    expect((entry.body as Entry).requirement.status).toBe("Archived");
    await api
      .call("post", path("demo-biz-a", `/${requirement.id}/confirm`), owner)
      .expect(409);
  });

  it("works with the seeded demo data and keeps its progress", async () => {
    const db = testClient("legal_test_api");
    await seed(db);
    for (const businessId of ["demo-biz-a", "demo-biz-b"]) {
      const before = await db.checklistItem.findMany({
        where: { businessId, status: "Completed" },
      });
      const entries = await list(businessId);
      expect(entries.length).toBeGreaterThan(0);
      for (const item of before)
        expect(
          await db.checklistItem.findUniqueOrThrow({ where: { id: item.id } }),
        ).toMatchObject({ status: "Completed" });
    }
    await db.$disconnect();
  });

  it("keeps businesses and roles apart", async () => {
    await api.call("get", path("demo-biz-c"), owner).expect(403);
    await api.call("get", path("demo-biz-a"), api.curator).expect(403);
    await api
      .call(
        "get",
        path("demo-biz-a", "/00000000-0000-0000-0000-000000000000"),
        owner,
      )
      .expect(404);
  });
});
