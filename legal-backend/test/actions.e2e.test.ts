import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

const owner = "dev-owner";
const path = (rest = "", businessId = "demo-biz-a") =>
  `/businesses/${businessId}/actions${rest}`;
const details = {
  title: "Demo private plan",
  description: "",
  priority: "Medium",
  startDate: null,
  dueDate: "2030-07-01",
  requirementId: null,
  notes: "",
};
interface Action {
  id: string;
  status: string;
  completedAt: string | null;
}
const create = async () =>
  (await api.call("post", path(), owner).send({ details }).expect(201))
    .body as Action;

describe("actions", () => {
  it("adds, edits, finishes and deletes", async () => {
    const made = await create();
    expect(made).toMatchObject({
      status: "To do",
      origin: "manual",
      dueDate: "2030-07-01",
      isDemo: true,
    });
    const edited = await api
      .call("put", path(`/${made.id}`), owner)
      .send({ ...details, title: "Renamed" })
      .expect(200);
    expect(edited.body).toMatchObject({ title: "Renamed" });
    const status = async (value: string) =>
      (
        await api
          .call("put", path(`/${made.id}/status`), owner)
          .send({ status: value })
          .expect(200)
      ).body as Action;
    expect((await status("Completed")).completedAt).not.toBeNull();
    expect((await status("In progress")).completedAt).toBeNull();
    await api.call("delete", path(`/${made.id}`), owner).expect(204);
    await api.call("delete", path(`/${made.id}`), owner).expect(404);
  });

  it("refuses bad input and links that are not this business's", async () => {
    const send = (changes: object, source?: object) =>
      api
        .call("post", path(), owner)
        .send({ details: { ...details, ...changes }, source });
    await send({ title: " " }).expect(400);
    await send({ startDate: "2030-08-01" }).expect(400);
    const unknown = "00000000-0000-4000-8000-000000000000";
    await send({ requirementId: unknown }).expect(404);
    await send({}, { origin: "gap", evidenceId: unknown }).expect(404);
  });

  it("keeps businesses and roles apart", async () => {
    const made = await create();
    const other = path(`/${made.id}`, "demo-biz-b");
    await api.call("put", other, owner).send(details).expect(404);
    await api.call("delete", other, owner).expect(404);
    const list = await api.call("get", path("", "demo-biz-b"), owner);
    expect(JSON.stringify(list.body)).not.toContain(made.id);
    await api.call("get", path(), "dev-other-owner").expect(403);
    await api.call("get", path(), api.curator).expect(403);
  });

  it("logs status changes without showing the title", async () => {
    const made = await create();
    await api
      .call("put", path(`/${made.id}/status`), owner)
      .send({ status: "Completed" })
      .expect(200);
    const log = await api.call("get", "/review/audit", api.reviewer);
    const mine = (log.body as { entityId: string }[]).filter(
      (e) => e.entityId === made.id,
    );
    expect(mine).toMatchObject([
      { label: "Private action", after: { status: "Completed" } },
    ]);
    expect(JSON.stringify(log.body)).not.toContain("Demo private plan");
  });
});
