import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

interface Version {
  id: string;
  status: string;
  comment: string | null;
  history: { text: string }[];
}
const versions = async (sourceId: string) => {
  const found = await api.call(
    "get",
    `/curator/sources/${sourceId}`,
    api.curator,
  );
  return (found.body as { versions: Version[] }).versions;
};
const step = (
  versionId: string,
  action: string,
  token = api.reviewer,
  body?: object,
) =>
  api.call("post", `/review/versions/${versionId}/${action}`, token).send(body);
const submit = (versionId: string, token = api.curator) =>
  api.call("post", `/curator/versions/${versionId}/submit`, token).expect(204);
const publishNow = { effectiveFrom: "2026-01-01", previous: "Superseded" };

describe("review", () => {
  it("is closed to other roles", async () => {
    for (const token of ["dev-owner", api.curator, "dev-compliance"]) {
      await api.call("get", "/review/queue", token).expect(403);
      await api.call("get", "/review/audit", token).expect(403);
    }
  });

  it("refuses the submitter, even with the Reviewer role", async () => {
    const both = "dev-curator-reviewer";
    const { sourceId, versionId } = await api.draft("Own (fictional)", both);
    await submit(versionId, both);
    // Starting does nothing for your own submission.
    await step(versionId, "start", both).expect(204);
    expect((await versions(sourceId))[0].status).toBe("Submitted");

    await step(versionId, "start").expect(204);
    await step(versionId, "approve", both).expect(403);
    await step(versionId, "return", both, { comment: "no" }).expect(403);
    await step(versionId, "approve").expect(204);
    await step(versionId, "publish", both, publishNow).expect(403);
    await step(versionId, "publish", api.reviewer, publishNow).expect(204);
    await step(versionId, "archive", both, { reason: "no" }).expect(403);
  });

  it("returns with a comment, and the curator resubmits", async () => {
    const { sourceId, versionId } = await api.draft("Return (fictional)");
    await submit(versionId);
    await step(versionId, "approve").expect(409);
    await step(versionId, "start").expect(204);
    await step(versionId, "return", api.reviewer, { comment: " " }).expect(400);
    await step(versionId, "return", api.reviewer, { comment: "Fix it" }).expect(
      204,
    );
    expect((await versions(sourceId))[0]).toMatchObject({
      status: "Returned",
      comment: "Fix it",
    });
    await submit(versionId);
  });

  it("hides drafts from a reviewer", async () => {
    const { versionId } = await api.draft("Hidden (fictional)");
    await api
      .call("get", `/review/versions/${versionId}`, api.reviewer)
      .expect(404);
  });

  it("will not publish unapproved or future-dated versions", async () => {
    const { versionId } = await api.draft("Early (fictional)");
    await submit(versionId);
    await step(versionId, "publish", api.reviewer, publishNow).expect(409);
    await step(versionId, "publish", api.reviewer, {
      ...publishNow,
      effectiveFrom: "2999-01-01",
    }).expect(400);
  });

  it("supersedes the old version when a new one is published", async () => {
    const { sourceId, versionId } = await api.draft("Amend (fictional)");
    await api.publish(versionId);
    const amend = () =>
      api.call("post", `/curator/sources/${sourceId}/versions`, api.curator);
    const started = await amend().expect(201);
    const next = (started.body as { versionId: string }).versionId;
    await amend().expect(409);
    await api.publish(next);

    const list = await versions(sourceId);
    expect(list.map((v) => v.status)).toEqual(["Published", "Superseded"]);
    expect(list[0].history.map((h) => h.text)).toContain(
      "Started from version 1",
    );
  });

  it("records every step in the audit log", async () => {
    const { versionId } = await api.draft("Audit (fictional)");
    await api.publish(versionId);
    await step(versionId, "archive", api.reviewer, { reason: "Old" }).expect(
      204,
    );
    const log = await api
      .call("get", "/review/audit", api.reviewer)
      .expect(200);
    const mine = (
      log.body as { entityId: string; action: string; actorId: string }[]
    ).filter((e) => e.entityId === versionId);
    expect(mine.map((e) => e.action).reverse()).toEqual([
      // Once when the source is created, once more by the publish helper.
      "Official file uploaded",
      "Official file uploaded",
      "Submitted",
      "Review started",
      "Approved",
      "Published",
      "Archived",
    ]);
    expect(mine[0].actorId).toBe("demo-reviewer");
  });
});
