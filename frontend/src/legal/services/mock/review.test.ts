import { describe, expect, it } from "vitest";
import { rolesFor } from "@/legal/config/navigation";
import { diffProvisions } from "@/legal/features/review/diff";
import { applicability } from "@/legal/features/review/publish";
import { createMockServices } from "@/legal/services/mock";

const A = "demo-person-a";
const B = "demo-person-b";
const fresh = () => {
  const session = { user: A };
  const services = createMockServices(
    () => new Date("2030-06-15T00:00:00Z"),
    () => false,
    () => session.user,
  );
  return { ...services, session };
};
const publish = {
  effectiveFrom: "2030-06-01",
  previous: "Superseded" as const,
};
const details = {
  ruleId: "ev-premises",
  title: "Demo scan",
  description: "",
  category: "Certificate",
  referenceNo: "",
  issueDate: "",
  expiryDate: null,
};
const file = () => new File(["x"], "scan.pdf", { type: "application/pdf" });

async function approve(
  s: ReturnType<typeof fresh>,
  versionId: string,
  admin = B,
) {
  s.session.user = admin;
  await s.review.startReview(versionId);
  await s.review.approveVersion(versionId);
}

describe("source review", () => {
  it("blocks reviewing your own submission and hides drafts", async () => {
    const s = fresh();
    await s.curator.submitVersion("ver-draft-1");
    await s.review.startReview("ver-draft-1");
    const own = await s.review.getVersionReview("ver-draft-1");
    expect(own).toMatchObject({ own: true, version: { status: "Submitted" } });
    for (const call of [
      () => s.review.approveVersion("ver-draft-1"),
      () => s.review.returnVersion("ver-draft-1", "No"),
      () => s.review.publishVersion("ver-draft-1", publish),
    ]) {
      await expect(call()).rejects.toThrow("someone else");
    }
    await expect(s.review.getVersionReview("ver-fee-1")).resolves.toBeDefined();
    s.session.user = B;
    await expect(s.review.approveVersion("ver-waste-1")).rejects.toThrow();
    const newId = await s.curator.newVersion("src-reg");
    await expect(s.review.getVersionReview(newId)).rejects.toThrow();
  });

  it("needs a comment to return, and the curator sees it", async () => {
    const s = fresh();
    await s.review.startReview("ver-waste-1");
    await expect(s.review.returnVersion("ver-waste-1", " ")).rejects.toThrow(
      "comment",
    );
    await s.review.returnVersion("ver-waste-1", "Add the number.");
    const detail = await s.curator.getSource("src-waste");
    expect(detail.versions[0]).toMatchObject({
      status: "Returned",
      comment: "Add the number.",
    });
  });

  it("shows nothing to owners until Publish", async () => {
    const s = fresh();
    await s.review.startReview("ver-waste-1");
    await s.review.approveVersion("ver-waste-1");
    expect(await s.knowledge.search("waste")).toEqual([]);
    await expect(
      s.review.publishVersion("ver-waste-1", {
        ...publish,
        effectiveFrom: "2030-07-01",
      }),
    ).rejects.toThrow("future");
    await s.review.publishVersion("ver-waste-1", publish);
    expect((await s.knowledge.search("waste")).length).toBeGreaterThan(0);
    const added = (await s.requirements.listChecklist("demo-biz-b")).find(
      (e) => e.requirement.title === "Keep a demo waste bin",
    );
    expect(added?.item).toMatchObject({
      status: "Not started",
      applicability: "applies",
    });
  });

  it("replaces the live version and flags changed guidance", async () => {
    const s = fresh();
    const id = await s.curator.newVersion("src-reg");
    const { provisions, requirements } = await s.curator.getSource("src-reg");
    const rows = provisions.filter((p) => p.versionId === id);
    await s.curator.saveProvisions(
      id,
      rows.map((p) =>
        p.number === "1" && p.kind === "section"
          ? { ...p, text: "New demo wording." }
          : p,
      ),
    );
    const dropped = requirements.find(
      (r) => r.versionId === id && r.basedOn === "req-display",
    )!;
    await s.curator.deleteRequirement(dropped.id);
    await s.curator.submitVersion(id);
    await approve(s, id);
    await s.review.publishVersion(id, publish);

    const { versions } = await s.curator.getSource("src-reg");
    expect(versions.filter((v) => v.status === "Published")).toHaveLength(1);
    const list = await s.requirements.listChecklist("demo-biz-a");
    const of = (requirementId: string) =>
      list.find((e) => e.requirement.id === requirementId);
    expect(of("req-register")?.item).toMatchObject({
      status: "Completed",
      guidanceUpdated: true,
    });
    expect(of("req-return")?.item.guidanceUpdated).toBeUndefined();
    expect(of("req-display")).toBeUndefined();
    const old = await s.requirements.getChecklistEntry(
      "demo-biz-a",
      "req-display",
    );
    expect(old.requirement.status).toBe("Archived");
  });

  it("archiving removes the source and its requirements", async () => {
    const s = fresh();
    s.session.user = B;
    await expect(s.review.archiveVersion("ver-food-1", "")).rejects.toThrow(
      "reason",
    );
    await s.review.archiveVersion("ver-food-1", "Sample reason");
    const sources = await s.knowledge.listSources();
    expect(sources.map((x) => x.source.id)).not.toContain("src-food");
    const list = await s.requirements.listChecklist("demo-biz-a");
    expect(list.map((e) => e.requirement.id)).not.toContain("req-premises");
    const deadlines = await s.deadlines.listDeadlines("demo-biz-a");
    expect(deadlines.map((d) => d.requirementId)).not.toContain("req-premises");
  });

  it("publishes a template only after someone else approves it", async () => {
    const s = fresh();
    const next = await s.curator.newTemplateVersion("tpl-register");
    await s.curator.submitTemplate(next.id);
    await expect(s.review.approveTemplate(next.id)).rejects.toThrow("someone");
    s.session.user = B;
    await s.review.approveTemplate(next.id);
    const shown = await s.knowledge.listTemplates("Services");
    expect(shown.map((t) => t.id)).toEqual([next.id]);
  });
});

describe("review helpers", () => {
  it("works out applicability", () => {
    const rule = { allOf: [{ fact: "handlesFood", equals: "yes" }] };
    expect(applicability(rule, { handlesFood: "Yes" }).result).toBe("applies");
    expect(applicability(rule, {}).result).toBe("unknown");
    expect(applicability(rule, { handlesFood: "no" }).result).toBe(
      "not_applicable",
    );
  });

  it("finds added, changed and removed entries", async () => {
    const { curator } = fresh();
    const { provisions } = await curator.getSource("src-draft");
    const [one] = provisions;
    const two = { ...one, id: "two", number: "2" };
    expect(diffProvisions([one], [{ ...one, text: "n" }, two])).toMatchObject([
      { type: "Changed" },
      { type: "Added" },
    ]);
    expect(diffProvisions([one], [])).toMatchObject([{ type: "Removed" }]);
  });

  it("keeps every administration page to the administrator", () => {
    expect(rolesFor("/legal/review")).toEqual(["ADMIN"]);
    expect(rolesFor("/legal/review/sources/x")).toEqual(["ADMIN"]);
    expect(rolesFor("/legal/review/audit")).toEqual(["ADMIN"]);
  });
});

describe("template archiving and evidence rules", () => {
  it("accepts only a rule of that requirement", async () => {
    const { evidence } = fresh();
    for (const ruleId of ["", "ev-register"]) {
      await expect(
        evidence.createEvidence(
          "demo-biz-a",
          "req-premises",
          { ...details, ruleId },
          file(),
        ),
      ).rejects.toThrow();
    }
  });

  it("keeps existing rule ids when a new version adds a rule", async () => {
    const s = fresh();
    const id = await s.curator.newVersion("src-food");
    const { requirements } = await s.curator.getSource("src-food");
    const draft = requirements.find(
      (r) => r.versionId === id && r.basedOn === "req-premises",
    )!;
    await s.curator.saveRequirement(id, draft.id, {
      ...draft,
      dateRule: null,
      evidenceRules: [
        ...draft.evidenceRules,
        { description: "Demo floor plan", required: true },
      ],
      provisionIds: draft.citations.map((c) => c.provisionId),
    });
    await s.curator.submitVersion(id);
    await approve(s, id);
    await s.review.publishVersion(id, publish);

    s.session.user = A;
    const { requirement } = await s.requirements.getChecklistEntry(
      "demo-biz-a",
      "req-premises",
    );
    // The rule that was already there keeps its id.
    expect(requirement.evidenceRules[0].id).toBe("ev-premises");
    expect(requirement.evidenceRules).toHaveLength(2);
  });

  it("archives a template, with a reason", async () => {
    const s = fresh();
    s.session.user = B;
    await expect(s.review.archiveTemplate("tpl-register", "")).rejects.toThrow(
      "reason",
    );
    await s.review.archiveTemplate("tpl-register", "Out of date");
    expect(await s.knowledge.listTemplates("Services")).toEqual([]);
    await expect(
      s.curator.newTemplateVersion("tpl-register"),
    ).rejects.toThrow();
  });
});
