import { afterEach, describe, expect, it, vi } from "vitest";
import { NotFoundError } from "@/legal/services/errors";
import { httpServices } from "@/legal/services/http";
import { devToken } from "@/legal/services/http/client";
import { readEvents } from "@/legal/services/http/stream";

// A fake server: no network.
function answer(...replies: Response[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    return Promise.resolve(replies[calls.length - 1]);
  });
  return calls;
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

// Sent in small pieces, as a network would.
function events(text: string) {
  const bytes = new TextEncoder().encode(text);
  return new Response(
    new ReadableStream({
      start(controller) {
        for (let at = 0; at < bytes.length; at += 7)
          controller.enqueue(bytes.slice(at, at + 7));
        controller.close();
      },
    }),
  );
}
const event = (name: string, data: object) =>
  `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;

afterEach(() => vi.unstubAllGlobals());

describe("stand-in sign-in", () => {
  it("picks a token from the test settings", () => {
    expect(devToken("OWNER", ["OWNER"], "demo-person-a")).toBe("dev-owner");
    expect(devToken("OWNER", ["OWNER"], "demo-person-b")).toBe(
      "dev-other-owner",
    );
    expect(devToken("CURATOR", ["CURATOR"])).toBe("dev-curator");
    expect(devToken("ADMIN", ["ADMIN"])).toBe("dev-admin");
    expect(devToken("ADMIN", ["CURATOR", "ADMIN"])).toBe("dev-curator-admin");
  });

  it("never picks a role that was not chosen", () => {
    expect(devToken("ADMIN", ["OWNER"], "demo-person-a")).toBe("dev-owner");
  });

  it("sends a token the server refuses when no role is chosen", () => {
    expect(devToken("OWNER", [])).toBe("no-role");
  });
});

describe("calls", () => {
  it("sends the token and keeps ids inside the path", async () => {
    const calls = answer(json([]));
    await httpServices.actions.listActions("../curator");
    expect(calls[0].url).toBe(
      "http://127.0.0.1:4000/api/legal/businesses/..%2Fcurator/actions",
    );
    expect(calls[0].init.headers).toMatchObject({
      Authorization: "Bearer dev-owner",
    });
  });

  it("passes on the server's words, and knows not found", async () => {
    answer(json({ message: "This version is Published." }, 409));
    await expect(httpServices.curator.submitVersion("v1")).rejects.toThrow(
      "This version is Published.",
    );
    answer(json({ message: "Not Found" }, 404));
    await expect(httpServices.evidence.getEvidence("b", "e")).rejects.toThrow(
      NotFoundError,
    );
  });

  it("sends the file itself, after the details", async () => {
    const calls = answer(json({}));
    const file = new File(["%PDF-1.7"], "proof.pdf");
    await httpServices.evidence.createEvidence(
      "b",
      "r",
      { title: "Demo" } as never,
      file,
    );
    const form = calls[0].init.body as FormData;
    expect([...form.keys()]).toEqual(["requirementId", "details", "file"]);
    expect((form.get("file") as File).name).toBe("proof.pdf");
  });

  it("downloads in two steps, and gives null when there is no file", async () => {
    const calls = answer(
      json({ url: "/api/legal/files/1?signature=x" }),
      new Response("contents"),
    );
    const file = await httpServices.evidence.getFile("b", "e", "v");
    expect(await file!.text()).toBe("contents");
    expect(calls[1].url).toBe(
      "http://127.0.0.1:4000/api/legal/files/1?signature=x",
    );
    answer(json({}, 404));
    expect(await httpServices.evidence.getFile("b", "e", "v")).toBeNull();
  });
});

describe("the assistant's stream", () => {
  it("reads events that arrive in pieces", async () => {
    const seen: string[] = [];
    await readEvents(
      events(event("text", { text: "One" }) + event("done", {})),
      (name) => seen.push(name),
    );
    expect(seen).toEqual(["text", "done"]);
  });

  it("reports the conversation and the text so far", async () => {
    answer(
      events(
        event("start", { conversationId: "c1" }) +
          event("text", { text: "Hello." }) +
          event("done", {}),
      ),
    );
    const onStart = vi.fn();
    const onText = vi.fn();
    const made = await httpServices.assistant.ask(
      "b",
      { conversationId: null, question: "Hi", requirementId: null },
      { onStart, onText },
    );
    expect(made).toBe("c1");
    expect(onStart).toHaveBeenCalledWith("c1");
    expect(onText).toHaveBeenCalledWith("Hello.");
  });

  it("says so when the answer is cut off", async () => {
    answer(events(event("start", { conversationId: "c1" })));
    await expect(
      httpServices.assistant.retry("b", "m", () => {}),
    ).rejects.toThrow("cut off");
  });
});
