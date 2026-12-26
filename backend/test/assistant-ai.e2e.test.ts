import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { UNAVAILABLE, WITHHELD } from "../src/legal/assistant/answer.js";
import { Embedder } from "../src/legal/assistant/embedder.js";
import { LlmProvider } from "../src/legal/assistant/llm-provider.js";
import { sections, startApi, type Api } from "./api.js";
import { testClient } from "./database.js";

// Needs the containers: docker compose up -d --wait
// A fake model and fake meanings: no key, no cost, no network.

// "glimmer" and "sparkle" mean the same; everything else is unrelated.
const axis = (i: number) =>
  Array.from({ length: 768 }, (_, at) => (at === i ? 1 : 0));
class FakeEmbedder extends Embedder {
  readonly model = "fake-embedding";
  readonly minSimilarity = 0.65;

  embed(texts: string[], kind: "question" | "passage") {
    return Promise.resolve(
      texts.map((text) =>
        /glimmer|sparkle/i.test(text)
          ? axis(0)
          : axis(kind === "question" ? 2 : 1),
      ),
    );
  }
}

let written = "A made-up duty applies [1].";
class FakeProvider extends LlmProvider {
  readonly name = "fake-model";

  async *answer() {
    for (const word of written.split(/(?<= )/))
      yield await Promise.resolve(word);
  }
}

const embedder = new FakeEmbedder();
let api: Api;
beforeAll(async () => {
  api = await startApi({}, [
    [Embedder, embedder],
    [LlmProvider, new FakeProvider()],
  ]);
}, 30_000);
afterAll(() => api.app.close());

async function ask(question: string) {
  const response = await api
    .call("post", "/businesses/demo-biz-a/questions", "dev-owner")
    .send({ conversationId: null, question, requirementId: null })
    .expect(200);
  const done = response.text.trim().split("\n\n").at(-1)!;
  const reply = JSON.parse(done.split("\ndata: ")[1]) as {
    status: string;
    content: string;
    citations: { label: string }[];
  };
  return { reply, stream: response.text };
}

const pending = async (sourceId: string) => {
  const found = await api.call(
    "get",
    `/curator/sources/${sourceId}`,
    api.curator,
  );
  return (found.body as { versions: { searchPending: boolean }[] }).versions[0]
    .searchPending;
};
const searchable = (sourceId: string) =>
  vi.waitFor(async () => expect(await pending(sourceId)).toBe(false), {
    timeout: 15_000,
    interval: 200,
  });

async function publish(title: string) {
  const source = await api.draft(title);
  await api.publish(source.versionId);
  return source;
}

describe("search by meaning", () => {
  it("finds a passage that uses other words", async () => {
    const { sourceId } = await publish("Glimmer (fictional)");
    await searchable(sourceId);
    const { reply } = await ask("sparkle?");
    expect(reply.status).toBe("done");
    expect(reply.citations[0].label).toBe("[1] Glimmer (fictional), s. 1");
    expect((await ask("unrelatedium?")).reply.status).toBe("not_available");
  });

  it("stays waiting while embedding fails, then retries", async () => {
    const fail = vi
      .spyOn(embedder, "embed")
      .mockRejectedValueOnce(new Error("Demo failure"));
    const { sourceId } = await publish("Retryium (fictional)");
    expect(await pending(sourceId)).toBe(true);
    await searchable(sourceId);
    expect(fail.mock.calls.length).toBeGreaterThan(1);
    fail.mockRestore();
  }, 30_000);

  it("says unavailable, not Not available, when it cannot search", async () => {
    const fail = vi
      .spyOn(embedder, "embed")
      .mockRejectedValue(new Error("Demo failure"));
    const { reply } = await ask("unrelatedium?");
    fail.mockRestore();
    expect(reply).toMatchObject({ status: "failed", content: UNAVAILABLE });
  });

  it("splits a long provision and cites it once", async () => {
    const source = await api.draft("Longium (fictional)");
    const long = "Longium wording that goes on. ".repeat(150);
    await api
      .call(
        "put",
        `/curator/versions/${source.versionId}/provisions`,
        api.curator,
      )
      .send(sections(long))
      .expect(204);
    await api.publish(source.versionId);
    await searchable(source.sourceId);
    const db = testClient("legal_test_api");
    const passages = await db.knowledgeChunk.count({
      where: { versionId: source.versionId },
    });
    await db.$disconnect();
    expect(passages).toBeGreaterThan(1);
    expect((await ask("longium")).reply.citations).toHaveLength(1);
  });
});

describe("what a model may say", () => {
  it("becomes Not available when the model finds no answer", async () => {
    written = "NOT_AVAILABLE";
    const { reply, stream } = await ask("glimmer");
    expect(reply).toMatchObject({ status: "not_available", citations: [] });
    expect(stream).not.toContain("NOT_AVAILABLE");
  });

  it("is withheld if it calls the business compliant", async () => {
    written = "Here is a line [1]. Your business is fully compliant [1].";
    const { reply, stream } = await ask("glimmer");
    expect(reply.content).toContain(WITHHELD);
    expect(reply.content).toContain("Text of Glimmer (fictional) [1]");
    expect(stream).not.toContain("compliant");
    written = "A made-up duty applies [1].";
  });
});
