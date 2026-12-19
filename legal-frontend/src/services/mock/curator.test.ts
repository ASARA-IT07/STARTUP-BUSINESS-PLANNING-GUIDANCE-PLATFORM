import { describe, expect, it } from "vitest";
import { rolesFor } from "@/config/navigation";
import { createMockServices } from "@/services/mock";

const fresh = () =>
  createMockServices(
    () => new Date("2030-06-15T00:00:00Z"),
    () => false,
  );
const source = {
  title: "Demo Signs Act (fictional)",
  type: "Act" as const,
  authority: "Demo Authority (fictional)",
  officialRef: "DEMO-signs",
  officialUrl: "",
  enactmentDate: "",
  effectiveDate: "2030-07-01",
  category: "Licences",
};
const input = (provisionId: string) => ({
  title: "Put up a demo sign",
  category: "Licences",
  explanation: "Sample only.",
  applicabilityRule: { allOf: [] },
  evidenceRules: [],
  dateRule: null,
  provisionIds: [provisionId],
});

const named = (name: string) => new File(["demo"], name);

describe("curator", () => {
  it("locks a submitted version until it is withdrawn", async () => {
    const { curator } = fresh();
    await curator.submitVersion("ver-draft-1");
    const { provisions } = await curator.getSource("src-draft");
    for (const call of [
      () => curator.saveProvisions("ver-draft-1", provisions),
      () => curator.saveRequirement("ver-draft-1", null, input("prov-draft-1")),
      () => curator.submitVersion("ver-draft-1"),
      () => curator.updateSource("src-draft", source),
    ]) {
      await expect(call()).rejects.toThrow("locked");
    }
    await curator.withdrawVersion("ver-draft-1");
    await curator.saveProvisions("ver-draft-1", provisions);
  });

  it("lets a returned version be fixed and resubmitted", async () => {
    const { curator } = fresh();
    const before = await curator.getSource("src-fee");
    expect(before.versions[0]).toMatchObject({ status: "Returned" });
    expect(before.versions[0].comment).toContain("Sample comment");
    await curator.saveProvisions("ver-fee-1", before.provisions);
    await curator.submitVersion("ver-fee-1");
    const after = await curator.getSource("src-fee");
    expect(after.versions[0]).toMatchObject({
      status: "Submitted",
      revision: 2,
    });
  });

  it("amends a copy, leaving what owners see unchanged", async () => {
    const services = fresh();
    const { curator, knowledge, requirements } = services;
    const id = await curator.newVersion("src-reg");
    await expect(curator.newVersion("src-reg")).rejects.toThrow("already");
    const detail = await curator.getSource("src-reg");
    const copy = detail.provisions.filter((p) => p.versionId === id);
    expect(copy).toHaveLength(3);
    const drafts = detail.requirements.filter((r) => r.versionId === id);
    expect(drafts.map((d) => d.basedOn)).toContain("req-register");
    expect(drafts[0].citations[0].versionId).toBe(id);
    await curator.saveProvisions(
      id,
      copy.map((p) => ({ ...p, heading: `Changed ${p.heading}` })),
    );
    const live = await knowledge.getSource("src-reg");
    expect(live.version.id).toBe("ver-reg-2");
    expect(await knowledge.search("Changed")).toEqual([]);
    const entry = await requirements.getChecklistEntry(
      "demo-biz-a",
      "req-register",
    );
    expect(entry.requirement.citations[0].versionId).toBe("ver-reg-2");
  });

  it("keeps new drafts away from owners and the assistant", async () => {
    const services = fresh();
    const { curator, knowledge } = services;
    const made = await curator.createSource(source, named("signs.pdf"));
    const [version] = (await curator.getSource(made.id)).versions;
    await expect(curator.submitVersion(version.id)).rejects.toThrow("section");
    const { provisions } = await curator.getSource("src-draft");
    await curator.saveProvisions(version.id, [
      { ...provisions[0], id: "prov-sign", heading: "Demo sign rule" },
    ]);
    await curator.saveRequirement(version.id, null, input("prov-sign"));
    await curator.submitVersion(version.id);
    expect(await knowledge.search("Demo sign")).toEqual([]);
    expect(
      (await knowledge.listSources()).map((s) => s.source.id),
    ).not.toContain(made.id);
  });

  it("checks files, fields and citations", async () => {
    const { curator } = fresh();
    await expect(curator.createSource(source, named("a.docx"))).rejects.toThrow(
      "PDF",
    );
    await expect(
      curator.createSource({ ...source, authority: "" }, named("a.pdf")),
    ).rejects.toThrow("authority");
    await expect(
      curator.saveRequirement("ver-draft-1", null, input("prov-reg-1")),
    ).rejects.toThrow("this version");
    await expect(
      curator.saveRequirement("ver-fee-1", "reqd-fee", {
        ...input("prov-fee-1"),
        dateRule: {
          daysAfter: 30,
          anchorFact: "registeredOn",
          provisionId: "other",
        },
      }),
    ).rejects.toThrow("cited");
    await expect(curator.saveProvisions("ver-fee-1", [])).rejects.toThrow(
      "cites",
    );
  });

  it("publishes a template to owners only after review", async () => {
    const { curator, knowledge } = fresh();
    const next = await curator.newTemplateVersion("tpl-register");
    expect(next).toMatchObject({ versionNo: 2, status: "Draft" });
    await curator.submitTemplate(next.id);
    await expect(
      curator.saveTemplate(next.id, next, named("x.txt")),
    ).rejects.toThrow("locked");
    const shown = await knowledge.listTemplates("Services");
    expect(shown.map((t) => t.id)).toEqual(["tpl-register"]);
  });

  it("shows reports without the business or its records", async () => {
    const { curator, assistant } = fresh();
    const id = await assistant.ask(
      "demo-biz-a",
      {
        conversationId: null,
        question: "What is outstanding?",
        requirementId: null,
      },
      { onStart: () => {}, onText: () => {} },
    );
    const [, reply] = await assistant.listMessages("demo-biz-a", id);
    await assistant.saveFeedback("demo-biz-a", reply.id, {
      issueType: "Other",
      comment: "Sample",
    });
    const [report] = await curator.listReports();
    expect(JSON.stringify(report)).not.toMatch(/demo-biz|marked Completed/);
    await curator.resolveReport(report.id);
    expect((await curator.listReports())[0].status).toBe("resolved");
  });

  it("is open to the Curator role only, and has no evidence", () => {
    for (const path of [
      "/legal/curator",
      "/legal/curator/sources/src-reg",
      "/legal/curator/requirements/new",
      "/legal/curator/reports",
    ])
      expect(rolesFor(path)).toEqual(["CURATOR"]);
    expect(Object.keys(fresh().curator).join()).not.toMatch(/evidence/i);
  });
});
