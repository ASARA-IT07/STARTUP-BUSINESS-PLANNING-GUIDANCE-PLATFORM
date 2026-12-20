import { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  NOT_AVAILABLE,
  UNAVAILABLE,
  UNCERTAIN,
} from "../src/legal/assistant/answer.js";
import { Indexer } from "../src/legal/assistant/indexing.js";
import { LlmProvider } from "../src/legal/assistant/llm-provider.js";
import { loadEnv } from "../src/config/env.js";
import { startApi, type Api } from "./api.js";
import { testClient } from "./database.js";

// Needs the containers: docker compose up -d --wait
// Each test publishes its own made-up word, so it finds only its own source.
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

const owner = "dev-owner";
const A = "demo-biz-a";
const B = "demo-biz-b";
const path = (rest: string, businessId = A) =>
  `/businesses/${businessId}/${rest}`;

interface Message {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  status: string;
  facts: string[];
  citations: { sourceId: string; label: string; versionDate: string }[];
}

const events = (text: string) =>
  text
    .trim()
    .split("\n\n")
    .map((block) => {
      const [event, data] = block.split("\n");
      return {
        event: event.slice("event: ".length),
        data: JSON.parse(data.slice("data: ".length)) as Message,
      };
    });

const question = (text: string, extra: object = {}) => ({
  conversationId: null,
  question: text,
  requirementId: null,
  ...extra,
});

async function ask(text: string, extra: object = {}) {
  const response = await api
    .call("post", path("questions"), owner)
    .send(question(text, extra))
    .expect(200)
    .expect("Content-Type", /text\/event-stream/);
  const all = events(response.text);
  expect(all[0].event).toBe("start");
  expect(all.at(-1)!.event).toBe("done");
  return { all, reply: all.at(-1)!.data };
}

async function publish(word: string) {
  const source = await api.draft(`${word} (fictional)`);
  await api.publish(source.versionId);
  return source;
}

describe("answering", () => {
  it("streams an answer that cites the source and version date", async () => {
    const { sourceId } = await publish("Zorbium");
    const { all, reply } = await ask("What about zorbium?");
    expect(all.filter((e) => e.event === "text").length).toBeGreaterThan(1);
    expect(reply).toMatchObject({ status: "done", facts: [] });
    expect(reply.content).toContain("Text of Zorbium (fictional) [1]");
    expect(reply.content).not.toContain(UNCERTAIN);
    expect(reply.citations).toEqual([
      expect.objectContaining({
        sourceId,
        label: "[1] Zorbium (fictional), s. 1",
        versionDate: "2026-01-01",
      }),
    ]);
    const saved = await api.call(
      "get",
      path(`conversations/${reply.conversationId}/messages`),
      owner,
    );
    expect((saved.body as Message[]).map((m) => m.role)).toEqual([
      "user",
      "assistant",
    ]);
  });

  it("says Not available without calling the model", async () => {
    const model = vi.spyOn(api.app.get(LlmProvider), "answer");
    const { reply } = await ask("What about qwertonium?");
    expect(reply).toMatchObject({
      status: "not_available",
      content: NOT_AVAILABLE,
      citations: [],
    });
    expect(model).not.toHaveBeenCalled();
    model.mockRestore();
  });

  it("never uses a draft, an archived or a replaced version", async () => {
    await api.draft("Draftium (fictional)");
    expect((await ask("draftium")).reply.status).toBe("not_available");

    const old = await publish("Oldium");
    const started = await api
      .call("post", `/curator/sources/${old.sourceId}/versions`, api.curator)
      .expect(201);
    const { versionId } = started.body as { versionId: string };
    await api.publish(versionId);
    // Only the new version's passage is left.
    const current = (await ask("oldium")).reply;
    expect(current.citations).toHaveLength(1);

    await api
      .call("post", `/review/versions/${versionId}/archive`, api.reviewer)
      .send({ reason: "Demo" })
      .expect(204);
    expect((await ask("oldium")).reply.status).toBe("not_available");
  });

  it("indexes published versions that have no passages yet", async () => {
    const { versionId } = await publish("Laterium");
    const db = testClient("legal_test_api");
    await db.knowledgeChunk.deleteMany({ where: { versionId } });
    expect((await ask("laterium")).reply.status).toBe("not_available");
    await api.app.get(Indexer).onApplicationBootstrap();
    expect((await ask("laterium")).reply.status).toBe("done");
    await db.$disconnect();
  });

  it("states checklist records apart from legal claims", async () => {
    const { reply } = await ask("What is outstanding on my checklist?");
    expect(reply.facts[0]).toMatch(/applicable requirements are marked/);
    expect(reply.status).toBe("done");
  });

  it("removes a citation that matches no passage", async () => {
    await publish("Inventium");
    const model = vi
      .spyOn(api.app.get(LlmProvider), "answer")
      .mockImplementation(async function* () {
        yield await Promise.resolve("True [1]. Invented [9].");
      });
    const { reply } = await ask("inventium");
    model.mockRestore();
    expect(reply.content).toBe(`True [1]. Invented.\n\n${UNCERTAIN}`);
    expect(reply.citations).toHaveLength(1);
  });

  it("keeps the question when the model fails, and can retry", async () => {
    await publish("Failium");
    const model = vi
      .spyOn(api.app.get(LlmProvider), "answer")
      .mockImplementation(() => {
        throw new Error("Demo failure");
      });
    const { reply } = await ask("failium");
    model.mockRestore();
    expect(reply).toMatchObject({ status: "failed", content: UNAVAILABLE });
    const retry = () =>
      api.call("post", path(`messages/${reply.id}/retry`), owner);
    const again = await retry().expect(200);
    expect(events(again.text).at(-1)!.data).toMatchObject({ status: "done" });
    await retry().expect(409);
  });

  it("refuses bad questions before anything is saved", async () => {
    const send = (body: object) =>
      api.call("post", path("questions"), owner).send(body);
    await send(question(" ")).expect(400);
    await send(question("x".repeat(1001))).expect(400);
    const unknown = "00000000-0000-4000-8000-000000000000";
    await send(question("hello", { conversationId: unknown })).expect(404);
    await send(question("hello", { requirementId: unknown })).expect(404);
  });
});

describe("conversations", () => {
  it("renames and archives, and keeps businesses apart", async () => {
    const { reply } = await ask("A very private question about nothingium");
    const id = reply.conversationId;
    const at = (rest: string, businessId = A) =>
      path(`conversations/${id}/${rest}`, businessId);
    const renamed = await api
      .call("put", at("title"), owner)
      .send({ title: "Renamed" })
      .expect(200);
    expect(renamed.body).toMatchObject({ title: "Renamed", businessId: A });
    const archived = await api
      .call("put", at("archived"), owner)
      .send({ archived: true })
      .expect(200);
    expect((archived.body as { archivedAt: string }).archivedAt).not.toBeNull();

    await api.call("get", at("messages", B), owner).expect(404);
    await api
      .call("put", at("title", B), owner)
      .send({ title: "Taken" })
      .expect(404);
    await api
      .call("post", path("questions", B), owner)
      .send(question("more", { conversationId: id }))
      .expect(404);
    await api
      .call("post", path(`messages/${reply.id}/retry`, B), owner)
      .expect(404);
    await api
      .call("put", path(`messages/${reply.id}/feedback`, B), owner)
      .send({ rating: "helpful", comment: "" })
      .expect(404);
    const other = await api.call("get", path("conversations", B), owner);
    expect(JSON.stringify(other.body)).not.toContain(id);
    await api.call("get", path("conversations"), "dev-other-owner").expect(403);
    await api.call("get", path("conversations"), api.curator).expect(403);
  });
});

describe("feedback", () => {
  it("keeps one per answer and reports without naming the business", async () => {
    await publish("Reportium");
    const { reply } = await ask("reportium");
    const send = (body: object) =>
      api.call("put", path(`messages/${reply.id}/feedback`), owner).send(body);
    await send({ issueType: "Wrong", comment: " " }).expect(400);
    await send({ rating: "not_helpful", comment: "" }).expect(200);
    const saved = await send({ issueType: "Wrong", comment: "Check this" });
    expect(saved.body).toMatchObject({
      rating: "not_helpful",
      status: "open",
    });
    const { id } = saved.body as { id: string };

    const mine = async () => {
      const list = await api
        .call("get", "/curator/reports", api.curator)
        .expect(200);
      return (list.body as { id: string }[]).filter((r) => r.id === id);
    };
    const [report] = await mine();
    expect(report).toMatchObject({ question: "reportium", status: "open" });
    expect(JSON.stringify(report)).not.toContain("demo-biz-a");
    await api.call("get", "/curator/reports", owner).expect(403);
    await api
      .call("post", `/curator/reports/${id}/resolve`, api.curator)
      .expect(204);
    expect(await mine()).toMatchObject([{ status: "resolved" }]);
  });
});

describe("rate limit", () => {
  it("answers 429 once the minute's questions are used", async () => {
    const redis = new Redis(loadEnv().REDIS_URL);
    const keys = await redis.keys("legal:ask:legal_test_api:demo-other-user:*");
    if (keys.length) await redis.del(...keys);
    redis.disconnect();
    const limited = await startApi({ ASSISTANT_PER_MINUTE: 2 });
    const send = () =>
      limited
        .call("post", path("questions", "demo-biz-c"), "dev-other-owner")
        .send(question("nothingium"));
    // Both within one clock minute.
    const left = 60_000 - (Date.now() % 60_000);
    if (left < 5000) await new Promise((r) => setTimeout(r, left + 100));
    await send().expect(200);
    await send().expect(200);
    await send().expect(429);
    await limited.app.close();
  }, 20_000);
});

describe("greetings and tidying up", () => {
  it("greets without searching or calling the model", async () => {
    const model = vi.spyOn(api.app.get(LlmProvider), "answer");
    const { reply, all } = await ask("Hiii!! 👋");
    expect(reply).toMatchObject({ status: "done", citations: [], facts: [] });
    expect(reply.content).toMatch(/Demo Bakery|thank/i);
    expect(all.map((e) => e.event)).toContain("text");
    expect(model).not.toHaveBeenCalled();
    model.mockRestore();
  });

  it("pins, unpins and deletes, for this owner and business only", async () => {
    const { reply } = await ask("hello");
    const one = path(`conversations/${reply.conversationId}`);
    const pinned = await api.call("patch", `${one}/pin`, owner).expect(200);
    expect(pinned.body).toMatchObject({ pinned: true });
    const unpinned = await api.call("delete", `${one}/pin`, owner).expect(200);
    expect(unpinned.body).toMatchObject({ pinned: false });

    const elsewhere = path(`conversations/${reply.conversationId}`, B);
    await api.call("patch", `${elsewhere}/pin`, owner).expect(404);
    await api.call("delete", elsewhere, owner).expect(404);
    await api.call("delete", one, "dev-other-owner").expect(403);

    await api
      .call("put", path(`messages/${reply.id}/feedback`), owner)
      .send({ issueType: "Wrong", comment: "Demo report" })
      .expect(200);
    await api.call("delete", one, owner).expect(204);
    await api.call("get", `${one}/messages`, owner).expect(404);
    await api.call("delete", one, owner).expect(404);
  });
});
