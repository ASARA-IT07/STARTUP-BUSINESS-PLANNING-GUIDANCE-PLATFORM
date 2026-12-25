import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sections, startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

const get = (path: string) => api.call("get", `/knowledge${path}`, "dev-owner");
const found = async (word: string) =>
  ((await get(`/search?q=${word}`).expect(200)).body as unknown[]).length;

describe("knowledge base", () => {
  it("never shows a source that is not published", async () => {
    const { sourceId, versionId } = await api.draft("Zebra (fictional)");
    await api
      .call("post", `/curator/versions/${versionId}/submit`, api.curator)
      .expect(204);
    await get(`/sources/${sourceId}`).expect(404);
    expect(await found("zebra")).toBe(0);
    const list = (await get("/sources").expect(200)).body as {
      source: { id: string };
    }[];
    expect(list.map((r) => r.source.id)).not.toContain(sourceId);
  });

  it("shows the published text, not the draft amendment", async () => {
    const { sourceId, versionId } = await api.draft("Otter (fictional)");
    await api.publish(versionId);
    const started = await api
      .call("post", `/curator/sources/${sourceId}/versions`, api.curator)
      .expect(201);
    const next = (started.body as { versionId: string }).versionId;
    await api
      .call("put", `/curator/versions/${next}/provisions`, api.curator)
      .send(sections("secretword"))
      .expect(204);

    const detail = (await get(`/sources/${sourceId}`).expect(200)).body as {
      state: string;
      version: { id: string; submittedBy: string | null; history: unknown[] };
      provisions: { id: string }[];
    };
    expect(detail.state).toBe("Current");
    expect(detail.version).toMatchObject({
      id: versionId,
      submittedBy: null,
      history: [],
    });
    expect(await found("secretword")).toBe(0);
    expect(await found("otter")).toBeGreaterThan(0);
    await get(`/sources/${sourceId}?versionId=${next}`).expect(404);
    const open = detail.provisions[0].id;
    await get(`/sources/${sourceId}/provisions/${open}`).expect(200);

    const draft = await api.call(
      "get",
      `/curator/sources/${sourceId}`,
      api.curator,
    );
    const hidden = (
      draft.body as { provisions: { id: string; versionId: string }[] }
    ).provisions.find((p) => p.versionId === next)!;
    await get(`/sources/${sourceId}/provisions/${hidden.id}`).expect(404);
  });

  it("needs a signed-in user", async () => {
    await api.call("get", "/knowledge/sources", "nobody").expect(401);
  });
});
