import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
let off: Api;
let on: Api;
beforeAll(async () => {
  off = await startApi();
  on = await startApi({ EVIDENCE_REVIEW: "on" });
});
afterAll(async () => {
  await off.app.close();
  await on.app.close();
});

const owner = "dev-owner";
const reviewer = "dev-compliance";
const pdf = Buffer.from("%PDF-1.7\nfictional certificate");
const base = (businessId = "demo-biz-a") => `/businesses/${businessId}`;

interface Version {
  id: string;
  fileName: string;
  reviewComment: string | null;
}
interface Evidence {
  id: string;
  status: string;
  versions: Version[];
}
interface Entry {
  item: { status: string };
  requirement: { id: string; title: string; evidenceRules: { id: string }[] };
}

// A published requirement asking for this many pieces of evidence.
async function duty(title: string, count = 1) {
  const source = await off.draft(title);
  await off.requirement(source, {
    title,
    evidenceRules: Array.from({ length: count }, (_, i) => ({
      description: `Demo certificate ${i + 1}`,
      required: true,
    })),
  });
  await off.publish(source.versionId);
  const list = await off.call("get", `${base()}/checklist`, owner);
  return (list.body as Entry[]).find((e) => e.requirement.title === title)!
    .requirement;
}

const statusOf = async (requirementId: string) =>
  (
    (await off.call("get", `${base()}/checklist/${requirementId}`, owner))
      .body as Entry
  ).item.status;

const details = (ruleId: string) => ({
  ruleId,
  title: "Demo certificate",
  description: "",
  category: "Certificate",
  referenceNo: "",
  issueDate: "",
  expiryDate: null,
});

const upload = (
  api: Api,
  requirementId: string,
  ruleId: string,
  data = pdf,
  name = "certificate.pdf",
) =>
  api
    .call("post", `${base()}/evidence`, owner)
    .field("requirementId", requirementId)
    .field("details", JSON.stringify(details(ruleId)))
    .attach("file", data, name);

const created = async (api: Api, requirementId: string, ruleId: string) =>
  (await upload(api, requirementId, ruleId).expect(201)).body as Evidence;

const act = (api: Api, id: string, action: string) =>
  api.call("post", `${base()}/evidence/${id}/${action}`, owner);

describe("uploading", () => {
  it("saves a draft and leaves the requirement as it was", async () => {
    const need = await duty("Upload duty");
    const before = await statusOf(need.id);
    const saved = await created(off, need.id, need.evidenceRules[0].id);
    expect(saved.status).toBe("Draft");
    expect(saved.versions[0].fileName).toBe("certificate.pdf");
    expect(await statusOf(need.id)).toBe(before);
  });

  it("refuses wrong files, details and rules", async () => {
    const need = await duty("Refusing duty");
    const rule = need.evidenceRules[0].id;
    const fake = Buffer.from("MZ not a pdf");
    await upload(off, need.id, rule, fake).expect(400);
    await upload(off, need.id, rule, pdf, "run.exe").expect(400);
    await upload(off, need.id, "some-other-rule").expect(400);
    await upload(off, need.id, rule, Buffer.alloc(11 * 1024 * 1024)).expect(
      413,
    );
    await off
      .call("post", `${base()}/evidence`, owner)
      .field("requirementId", need.id)
      .field("details", "not json")
      .attach("file", pdf, "a.pdf")
      .expect(400);
  });

  it("gives a link that downloads the file, and only that link", async () => {
    const need = await duty("Download duty");
    const saved = await created(off, need.id, need.evidenceRules[0].id);
    const path = `${base()}/evidence/${saved.id}/versions/${saved.versions[0].id}/file`;
    const link = (await off.call("get", path, owner).expect(200)).body as {
      url: string;
      expiresAt: string;
    };
    expect(Date.parse(link.expiresAt)).toBeGreaterThan(Date.now());
    const server = request(off.app.getHttpServer());
    const file = await server.get(link.url).expect(200);
    expect(file.headers["content-disposition"]).toContain("attachment");
    expect(file.body).toEqual(pdf);
    await server
      .get(link.url.replace(/signature=./, "signature=_"))
      .expect(403);
    await server.get(link.url.split("?")[0]).expect(403);
  });

  it("keeps businesses and roles apart", async () => {
    const need = await duty("Private duty");
    const saved = await created(off, need.id, need.evidenceRules[0].id);
    const own = `${base()}/evidence/${saved.id}`;
    // The same owner's other business cannot see it, and nobody else at all.
    await off
      .call("get", `${base("demo-biz-b")}/evidence/${saved.id}`, owner)
      .expect(404);
    await off
      .call("delete", `${base("demo-biz-b")}/evidence/${saved.id}`, owner)
      .expect(404);
    await off.call("get", own, "dev-other-owner").expect(403);
    for (const token of ["dev-curator", "dev-reviewer", reviewer])
      await off.call("get", own, token).expect(403);
  });

  it("replaces, edits and deletes a draft", async () => {
    const need = await duty("Draft duty");
    const rule = need.evidenceRules[0].id;
    const saved = await created(off, need.id, rule);
    const own = `${base()}/evidence/${saved.id}`;
    await off
      .call("patch", own, owner)
      .send({ ...details(rule), title: "Renamed" })
      .expect(200);
    const replaced = await act(off, saved.id, "versions")
      .attach("file", pdf, "newer.pdf")
      .expect(200);
    expect((replaced.body as Evidence).versions).toHaveLength(2);
    await off.call("delete", own, owner).expect(204);
    await off.call("get", own, owner).expect(404);
  });
});

describe("evidence review", () => {
  it("is closed while the switch is off", async () => {
    const need = await duty("Switched off duty");
    const saved = await created(off, need.id, need.evidenceRules[0].id);
    await act(off, saved.id, "submit").expect(409);
    const queue = await off.call("get", "/review/evidence", reviewer);
    expect(queue.body).toEqual([]);
    await off.call("get", `/review/evidence/${saved.id}`, reviewer).expect(409);
  });

  it("never shows a draft, and lets it be withdrawn", async () => {
    const need = await duty("Withdraw duty");
    const saved = await created(on, need.id, need.evidenceRules[0].id);
    const open = () => on.call("get", `/review/evidence/${saved.id}`, reviewer);
    await open().expect(404);
    await act(on, saved.id, "submit").expect(200);
    expect(await statusOf(need.id)).toBe("Under review");
    await act(on, saved.id, "withdraw").expect(200);
    expect(await statusOf(need.id)).toBe("Evidence required");
    await open().expect(404);
  });

  it("completes only when every required piece is accepted", async () => {
    const need = await duty("Two part duty", 2);
    const [first, second] = need.evidenceRules.map((r) => r.id);
    const one = await created(on, need.id, first);
    const two = await created(on, need.id, second);
    for (const piece of [one, two])
      await act(on, piece.id, "submit").expect(200);
    const accept = (id: string) =>
      on.call("post", `/review/evidence/${id}/accept`, reviewer);

    const opened = await on
      .call("get", `/review/evidence/${one.id}`, reviewer)
      .expect(200);
    expect(opened.body).toMatchObject({
      evidence: { status: "Under review" },
      businessName: "Demo Bakery",
      requirementTitle: "Two part duty",
    });
    await accept(one.id).expect(204);
    expect(await statusOf(need.id)).toBe("Under review");
    await accept(one.id).expect(404);
    await accept(two.id).expect(204);
    expect(await statusOf(need.id)).toBe("Completed");
  });

  it("returns with a comment, then accepts the correction", async () => {
    const need = await duty("Returned duty");
    const saved = await created(on, need.id, need.evidenceRules[0].id);
    await act(on, saved.id, "submit").expect(200);
    const send = (comment: string) =>
      on
        .call("post", `/review/evidence/${saved.id}/return`, reviewer)
        .send({ comment });
    await send(" ").expect(400);
    await send("Unreadable").expect(204);
    expect(await statusOf(need.id)).toBe("Needs attention");
    await act(on, saved.id, "submit").expect(409);
    await on
      .call("delete", `${base()}/evidence/${saved.id}`, owner)
      .expect(409);

    const fixed = (
      await act(on, saved.id, "versions")
        .attach("file", pdf, "clear.pdf")
        .expect(200)
    ).body as Evidence;
    expect(fixed.versions[0].reviewComment).toBe("Unreadable");
    await act(on, saved.id, "submit").expect(200);
    await on
      .call("post", `/review/evidence/${saved.id}/accept`, reviewer)
      .expect(204);
    expect(await statusOf(need.id)).toBe("Completed");
  });

  it("shows a reviewer only submitted versions, and logs each view", async () => {
    const need = await duty("Logged duty");
    const saved = await created(on, need.id, need.evidenceRules[0].id);
    const replaced = (
      await act(on, saved.id, "versions")
        .attach("file", pdf, "sent.pdf")
        .expect(200)
    ).body as Evidence;
    await act(on, saved.id, "submit").expect(200);
    const opened = await on
      .call("get", `/review/evidence/${saved.id}`, reviewer)
      .expect(200);
    const seen = (opened.body as { evidence: Evidence }).evidence;
    expect(seen.versions.map((v) => v.fileName)).toEqual(["sent.pdf"]);
    expect(JSON.stringify(seen)).not.toContain("certificate.pdf");

    const link = (versionId: string) =>
      on.call(
        "get",
        `/review/evidence/${saved.id}/versions/${versionId}/file`,
        reviewer,
      );
    await link(replaced.versions[0].id).expect(404);
    await link(replaced.versions[1].id).expect(200);

    const log = await on.call("get", "/review/audit", on.reviewer);
    const actions = (log.body as { entityId: string; action: string }[])
      .filter((e) => e.entityId === saved.id)
      .map((e) => e.action);
    expect(actions).toEqual(expect.arrayContaining(["Viewed", "File opened"]));
  });
});
