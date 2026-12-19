import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

interface Template {
  id: string;
  status: string;
  versionNo: number;
  fileName: string;
  replacesId: string | null;
  submittedBy: string | null;
  requirementIds: string[];
}

const form = Buffer.from("Demo form (fictional)\nName: ______");
const details = (sourceId: string, changes: object = {}) =>
  JSON.stringify({
    title: "Demo form (fictional)",
    sourceId,
    businessTypes: ["Food retail"],
    requirementIds: [],
    ...changes,
  });

async function draft(token = api.curator, changes: object = {}) {
  const { sourceId, versionId } = await api.draft("Form source (fictional)");
  const made = await api
    .call("post", "/curator/templates", token)
    .field("details", details(sourceId, changes))
    .attach("file", form, "form.txt")
    .expect(201);
  return { sourceId, versionId, template: made.body as Template };
}

const curator = (id: string, action: string, token = api.curator) =>
  api.call("post", `/curator/templates/${id}/${action}`, token);
const review = (
  id: string,
  action: string,
  body?: object,
  token = api.reviewer,
) => api.call("post", `/review/templates/${id}/${action}`, token).send(body);
const publish = async (id: string) => {
  await curator(id, "submit").expect(204);
  await review(id, "approve").expect(204);
};
const visible = async (type = "Food retail") =>
  (
    (
      await api
        .call("get", `/knowledge/templates?businessType=${type}`, "dev-owner")
        .expect(200)
    ).body as Template[]
  ).map((t) => t.id);
const download = async (path: string, token: string) => {
  const link = await api.call("get", path, token).expect(200);
  return request(api.app.getHttpServer())
    .get((link.body as { url: string }).url)
    .expect(200);
};

describe("templates", () => {
  it("is hidden until approved, and only for its business types", async () => {
    const { template } = await draft();
    const mine = `/knowledge/templates/${template.id}/file?businessType=Food%20retail`;
    expect(await visible()).not.toContain(template.id);
    await api.call("get", mine, "dev-owner").expect(404);
    // A reviewer cannot open a draft either.
    const reviewFile = `/review/templates/${template.id}/file`;
    await api.call("get", reviewFile, api.reviewer).expect(404);

    await curator(template.id, "submit").expect(204);
    const seen = await download(reviewFile, api.reviewer);
    expect(seen.text).toBe(form.toString());
    await review(template.id, "approve").expect(204);

    expect(await visible()).toContain(template.id);
    expect(await visible("Services")).not.toContain(template.id);
    expect((await download(mine, "dev-owner")).text).toBe(form.toString());
    await api
      .call(
        "get",
        `/knowledge/templates/${template.id}/file?businessType=Services`,
        "dev-owner",
      )
      .expect(404);
  });

  it("refuses wrong files, types, sources and requirements", async () => {
    const { sourceId } = await api.draft("Refusing form (fictional)");
    const send = (changes: object, name = "form.txt", data = form) =>
      api
        .call("post", "/curator/templates", api.curator)
        .field("details", details(sourceId, changes))
        .attach("file", data, name);
    const unknown = "00000000-0000-4000-8000-000000000000";
    await send({ businessTypes: ["Mining"] }).expect(400);
    await send({ sourceId: unknown }).expect(400);
    await send({ requirementIds: [unknown] }).expect(400);
    await send({}, "form.exe").expect(400);
    await send({}, "form.pdf").expect(400);
  });

  it("refuses self-approval, even with the Reviewer role", async () => {
    const both = "dev-curator-reviewer";
    const { template } = await draft();
    await curator(template.id, "submit", both).expect(204);
    await review(template.id, "approve", undefined, both).expect(403);
    await review(template.id, "return", { comment: "no" }, both).expect(403);
    await review(template.id, "approve").expect(204);
    await review(template.id, "archive", { reason: "no" }, both).expect(403);
  });

  it("returns with a comment and locks while submitted", async () => {
    const { sourceId, template } = await draft();
    const edit = () =>
      api
        .call("put", `/curator/templates/${template.id}`, api.curator)
        .field("details", details(sourceId, { title: "Edited" }));
    await curator(template.id, "submit").expect(204);
    await edit().expect(409);
    await review(template.id, "return", { comment: " " }).expect(400);
    await review(template.id, "return", { comment: "Fix it" }).expect(204);
    await edit().attach("file", form, "newer.txt").expect(200);
    const after = (await edit().expect(200)).body as Template;
    expect(after.fileName).toBe("newer.txt");
    await curator(template.id, "submit").expect(204);
    await curator(template.id, "withdraw").expect(204);
  });

  it("keeps the old one visible until its replacement is approved", async () => {
    const { template } = await draft();
    await publish(template.id);
    const next = (await curator(template.id, "versions").expect(201))
      .body as Template;
    expect(next).toMatchObject({ versionNo: 2, replacesId: template.id });
    await curator(template.id, "versions").expect(409);
    expect(await visible()).toContain(template.id);
    expect(await visible()).not.toContain(next.id);

    await publish(next.id);
    expect(await visible()).toContain(next.id);
    expect(await visible()).not.toContain(template.id);
    await review(next.id, "archive", { reason: "Old" }).expect(204);
    expect(await visible()).not.toContain(next.id);
  });

  it("shows templates in the review queue", async () => {
    const { template } = await draft();
    await curator(template.id, "submit").expect(204);
    const queue = await api.call("get", "/review/queue", api.reviewer);
    const { templates } = queue.body as {
      templates: { template: Template; own: boolean }[];
    };
    expect(templates.find((t) => t.template.id === template.id)?.own).toBe(
      false,
    );
  });

  it("is closed to other roles", async () => {
    for (const token of ["dev-owner", api.reviewer, "dev-compliance"])
      await api.call("get", "/curator/templates", token).expect(403);
    await review("x", "approve", undefined, api.curator).expect(403);
  });
});
