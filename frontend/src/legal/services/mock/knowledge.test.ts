import { describe, expect, it } from "vitest";
import { neighbours } from "@/legal/features/knowledge/reading";
import { NotFoundError } from "@/legal/services/errors";
import { createMockServices } from "@/legal/services/mock";

const { knowledge } = createMockServices(
  () => new Date("2030-06-15T00:00:00Z"),
);

describe("knowledge base", () => {
  it("never shows unpublished content", async () => {
    const listed = await knowledge.listSources();
    expect(listed.map((s) => s.source.id)).not.toContain("src-draft");
    expect(await knowledge.search("Unpublished")).toEqual([]);
    for (const call of [
      () => knowledge.getSource("src-draft"),
      () => knowledge.getSource("src-draft", "ver-draft-1"),
      () => knowledge.getSource("src-reg", "ver-draft-1"),
      () => knowledge.getProvision("src-draft", "prov-draft-1"),
      () => knowledge.getProvision("src-reg", "prov-draft-1"),
    ]) {
      await expect(call()).rejects.toThrow(NotFoundError);
    }
  });

  it("shows the chosen version's own text", async () => {
    const now = await knowledge.getSource("src-reg");
    expect(now.state).toBe("Current");
    expect(now.versions.map((v) => v.id)).toEqual(["ver-reg-2", "ver-reg-1"]);
    const old = await knowledge.getSource("src-reg", "ver-reg-1");
    expect(old.state).toBe("Amended");
    expect(old.provisions.map((p) => p.versionId)).toEqual(
      old.provisions.map(() => "ver-reg-1"),
    );
    expect(old.provisions.map((p) => p.text).join()).toContain("Old wording");
    const provision = await knowledge.getProvision("src-reg", "prov-reg-old-1");
    expect(provision.state).toBe("Amended");
  });

  it("searches current published titles and text only", async () => {
    const titles = await knowledge.search("food premises act");
    expect(titles[0]).toMatchObject({
      source: { id: "src-food" },
      provision: null,
    });
    const text = await knowledge.search("yearly return");
    expect(text.map((r) => r.provision?.id)).toEqual(["prov-reg-2"]);
    expect(await knowledge.search("Old wording")).toEqual([]);
    expect(await knowledge.search("  ")).toEqual([]);
  });

  it("skips part headings when moving between sections", async () => {
    const { provisions } = await knowledge.getSource("src-reg");
    const first = neighbours(provisions, "prov-reg-1");
    expect(first.previous).toBeUndefined();
    expect(first.next?.id).toBe("prov-reg-2");
  });

  it("gives only approved templates for the business type", async () => {
    const ids = async (type: string) =>
      (await knowledge.listTemplates(type)).map((t) => t.id);
    expect(await ids("Food retail")).toEqual(["tpl-register", "tpl-food"]);
    expect(await ids("Services")).toEqual(["tpl-register"]);
    const file = await knowledge.getTemplateFile("tpl-food", "Food retail");
    expect(await file.text()).toContain("DEMO SAMPLE");
    for (const id of ["tpl-food", "tpl-draft"]) {
      await expect(knowledge.getTemplateFile(id, "Services")).rejects.toThrow(
        NotFoundError,
      );
    }
  });
});
