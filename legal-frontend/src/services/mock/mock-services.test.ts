import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { NotFoundError } from "@/services/errors";
import { createMockServices } from "@/services/mock";
import { createDemoData } from "@/services/mock/demo-data";
import { clearLegalCache, queryKeys } from "@/services/query-keys";

const TODAY = new Date("2030-06-15T00:00:00Z");
const services = createMockServices(() => TODAY);
const [A, B] = ["demo-biz-a", "demo-biz-b"];

const lists: Record<string, (id: string) => Promise<object[]>> = {
  checklist: async (id) =>
    (await services.requirements.listChecklist(id)).map((e) => e.item),
  evidence: (id) => services.evidence.listEvidence(id),
  actions: (id) => services.actions.listActions(id),
  deadlines: (id) => services.deadlines.listDeadlines(id),
  reminders: (id) => services.deadlines.listReminders(id),
  conversations: (id) => services.assistant.listConversations(id),
};

describe("business isolation", () => {
  it.each(Object.entries(lists))(
    "%s only returns the asked business",
    async (_name, list) => {
      for (const businessId of [A, B]) {
        const rows = await list(businessId);
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) expect(row).toMatchObject({ businessId });
      }
      expect(await list("someone-else")).toEqual([]);
    },
  );

  it("does not open another business's records by ID", async () => {
    await expect(services.evidence.getEvidence(B, "evd-a1")).rejects.toThrow(
      NotFoundError,
    );
    await expect(
      services.assistant.listMessages(B, `conv-${A}`),
    ).rejects.toThrow(NotFoundError);
    await expect(
      services.requirements.getChecklistEntry(A, "nope"),
    ).rejects.toThrow(NotFoundError);
  });

  it("returns copies, so callers cannot change stored data", async () => {
    const [first] = await services.evidence.listEvidence(A);
    first.title = "changed";
    expect((await services.evidence.getEvidence(A, first.id)).title).not.toBe(
      "changed",
    );
  });
});

describe("published content only", () => {
  it("hides draft and superseded versions", async () => {
    const sources = await services.knowledge.listSources();
    expect(sources.map((s) => s.version.id)).toEqual([
      "ver-reg-2",
      "ver-food-1",
    ]);
    await expect(services.knowledge.getSource("src-draft")).rejects.toThrow(
      NotFoundError,
    );
  });

  it("hides unapproved templates", async () => {
    const templates = await services.knowledge.listTemplates("Services");
    expect(templates.map((t) => t.id)).toEqual(["tpl-register"]);
  });
});

describe("demo data", () => {
  const data = createDemoData(TODAY);
  const statutory = data.deadlines.filter((d) => d.type === "statutory");

  it("labels every record as demo", () => {
    for (const rows of Object.values(data)) {
      for (const row of rows) expect(row.isDemo).toBe(true);
    }
  });

  it("creates statutory deadlines only from a cited date rule", () => {
    expect(statutory.length).toBeGreaterThan(0);
    for (const deadline of statutory) {
      const requirement = data.requirements.find(
        (r) => r.id === deadline.requirementId,
      );
      expect(requirement?.dateRule).toBeTruthy();
      expect(deadline.citation).toEqual(requirement?.dateRule?.citation);
    }
  });

  it("has both overdue and upcoming statutory deadlines", () => {
    const today = TODAY.toISOString().slice(0, 10);
    expect(statutory.some((d) => d.dueDate < today)).toBe(true);
    expect(statutory.some((d) => d.dueDate > today)).toBe(true);
  });
});

describe("cache clearing", () => {
  it("drops all Legal data but keeps the business list", () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.businesses, []);
    client.setQueryData(queryKeys.business(A, "evidence"), ["private"]);
    client.setQueryData(queryKeys.platform("sources"), []);
    clearLegalCache(client);
    expect(
      client.getQueryData(queryKeys.business(A, "evidence")),
    ).toBeUndefined();
    expect(client.getQueryData(queryKeys.platform("sources"))).toBeUndefined();
    expect(client.getQueryData(queryKeys.businesses)).toEqual([]);
  });
});

describe("completing a requirement (D3)", () => {
  // Review on: evidence decides completion. Review off is covered in evidence.test.ts.
  const fresh = () =>
    createMockServices(
      () => TODAY,
      () => true,
    ).requirements;

  it("lets the owner confirm and reopen one that needs no evidence", async () => {
    const requirements = fresh();
    const done = await requirements.confirmRequirement(A, "req-display");
    expect(done.item).toMatchObject({
      status: "Completed",
      completedAt: "2030-06-15",
    });
    await expect(
      requirements.confirmRequirement(A, "req-display"),
    ).rejects.toThrow("already");
    const open = await requirements.reopenRequirement(A, "req-display");
    expect(open.item).toMatchObject({
      status: "Not started",
      completedAt: null,
    });
    expect(open.item.history).toHaveLength(3);
  });

  it("refuses one that needs evidence, even with a draft uploaded", async () => {
    await expect(fresh().confirmRequirement(A, "req-premises")).rejects.toThrow(
      "evidence",
    );
  });

  it("refuses one that does not apply", async () => {
    await expect(fresh().confirmRequirement(A, "req-export")).rejects.toThrow(
      "apply",
    );
  });

  it("changes only the asked business", async () => {
    const requirements = fresh();
    await requirements.confirmRequirement(A, "req-display");
    const other = await requirements.getChecklistEntry(B, "req-display");
    expect(other.item.status).toBe("Not started");
    await expect(
      requirements.confirmRequirement("someone-else", "req-display"),
    ).rejects.toThrow(NotFoundError);
  });
});
