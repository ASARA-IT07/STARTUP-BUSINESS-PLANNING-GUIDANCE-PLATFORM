import { describe, expect, it } from "vitest";
import { NOT_AVAILABLE, UNAVAILABLE } from "@/features/assistant/answer";
import { NotFoundError } from "@/services/errors";
import { createMockServices } from "@/services/mock";

const [A, B] = ["demo-biz-a", "demo-biz-b"];
const fresh = () =>
  createMockServices(
    () => new Date("2030-06-15T00:00:00Z"),
    () => false,
  );
const quiet = { onStart: () => {}, onText: () => {} };

async function ask(
  question: string,
  requirementId: string | null = null,
  services = fresh(),
) {
  const id = await services.assistant.ask(
    A,
    { conversationId: null, question, requirementId },
    quiet,
  );
  const messages = await services.assistant.listMessages(A, id);
  return { id, services, reply: messages[1], messages };
}

describe("assistant", () => {
  it("cites published, current text for every legal answer", async () => {
    const { reply, services } = await ask("How do I register?");
    expect(reply.status).toBe("done");
    expect(reply.citations.length).toBeGreaterThan(0);
    for (const citation of reply.citations) {
      const found = await services.knowledge.getProvision(
        citation.sourceId,
        citation.provisionId,
      );
      expect(found.state).toBe("Current");
      expect(citation.versionDate).toBe(found.version.effectiveFrom);
    }
    expect(reply.content).toContain("[1]");
  });

  it.each(["What is the weather?", "Unpublished", "Old wording"])(
    "says Not available for %s",
    async (question) => {
      const { reply } = await ask(question);
      expect(reply).toMatchObject({
        status: "not_available",
        content: NOT_AVAILABLE,
        citations: [],
      });
    },
  );

  it("labels checklist facts apart and never judges compliance", async () => {
    const { reply } = await ask("Am I compliant? What is outstanding?");
    expect(reply.facts?.[0]).toBe(
      "2 of 5 applicable requirements are marked Completed.",
    );
    expect(reply.citations).toEqual([]);
    expect(reply.content).toBe("");
    const all = `${reply.content} ${reply.facts?.join(" ")}`.toLowerCase();
    expect(all).not.toContain("compliant");
    expect(all).not.toContain("legally approved");
  });

  it("uses the requirement the owner came from", async () => {
    const { reply } = await ask("Tell me about this", "req-premises");
    expect(reply.citations.map((c) => c.provisionId)).toEqual(["prov-food-1"]);
    expect(reply.facts?.[0]).toContain("Evidence required");
  });

  it("saves the question before answering and streams the text", async () => {
    const services = fresh();
    const seen: string[] = [];
    let saved = 0;
    const id = await services.assistant.ask(
      A,
      {
        conversationId: null,
        question: "premises permit",
        requirementId: null,
      },
      {
        onStart: () => saved++,
        onText: (text) => seen.push(text),
      },
    );
    expect(saved).toBe(1);
    expect(seen.at(-1)).toContain("Demo premises permit");
    const list = await services.assistant.listConversations(A);
    expect(list.find((c) => c.id === id)?.title).toBe("premises permit");
  });

  it("shows unavailable, separately, and can retry", async () => {
    let down = true;
    const services = createMockServices(
      () => new Date("2030-06-15T00:00:00Z"),
      () => false,
      () => down,
    );
    const { reply } = await ask("register", null, services);
    expect(reply).toMatchObject({ status: "failed", content: UNAVAILABLE });
    down = false;
    await services.assistant.retry(A, reply.id, () => {});
    const [, again] = await services.assistant.listMessages(
      A,
      reply.conversationId,
    );
    expect(again.status).toBe("done");
  });

  it("keeps one business out of another's conversations", async () => {
    const { id, reply, services } = await ask("register");
    const { assistant } = services;
    for (const call of [
      () => assistant.listMessages(B, id),
      () => assistant.renameConversation(B, id, "Mine"),
      () => assistant.setArchived(B, id, true),
      () => assistant.saveFeedback(B, reply.id, { comment: "" }),
      () =>
        assistant.ask(
          B,
          { conversationId: id, question: "hi", requirementId: null },
          quiet,
        ),
    ]) {
      await expect(call()).rejects.toThrow(NotFoundError);
    }
  });

  it("renames, archives and records one feedback per answer", async () => {
    const { id, reply, services } = await ask("register");
    const { assistant } = services;
    await assistant.renameConversation(A, id, "Registration");
    const archived = await assistant.setArchived(A, id, true);
    expect(archived).toMatchObject({ title: "Registration" });
    expect(archived.archivedAt).toBeTruthy();
    await expect(assistant.renameConversation(A, id, " ")).rejects.toThrow();
    await assistant.saveFeedback(A, reply.id, {
      rating: "helpful",
      comment: "",
    });
    await expect(
      assistant.saveFeedback(A, reply.id, { issueType: "Other", comment: "" }),
    ).rejects.toThrow("Describe");
    await assistant.saveFeedback(A, reply.id, {
      issueType: "Other",
      comment: "Unclear",
    });
    const all = await assistant.listFeedback(A);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ rating: "helpful", status: "open" });
  });

  it("answers a greeting without searching, naming the business", async () => {
    const { reply, services } = await ask("hi");
    const { name } = await services.business.getBusiness(A);
    expect(reply).toMatchObject({ status: "done", citations: [] });
    expect(reply.content).toContain(name);
  });

  it("searches when a greeting comes with a question", async () => {
    const { reply } = await ask("hi, how do I register?");
    expect(reply.citations.length).toBeGreaterThan(0);
  });

  it("pins, unpins and deletes, only for the business that owns it", async () => {
    const { id, reply, services } = await ask("register");
    const { assistant } = services;
    expect(await assistant.pinConversation(A, id)).toMatchObject({
      pinned: true,
    });
    expect(await assistant.unpinConversation(A, id)).toMatchObject({
      pinned: false,
    });
    await assistant.saveFeedback(A, reply.id, {
      issueType: "Other",
      comment: "Unclear",
    });
    for (const call of [
      () => assistant.pinConversation(B, id),
      () => assistant.unpinConversation(B, id),
      () => assistant.deleteConversation(B, id),
    ]) {
      await expect(call()).rejects.toThrow(NotFoundError);
    }
    await assistant.deleteConversation(A, id);
    await expect(assistant.listMessages(A, id)).rejects.toThrow(NotFoundError);
    const left = await assistant.listConversations(A);
    expect(left.map((c) => c.id)).not.toContain(id);
    expect(await assistant.listFeedback(A)).toEqual([]);
  });
});
