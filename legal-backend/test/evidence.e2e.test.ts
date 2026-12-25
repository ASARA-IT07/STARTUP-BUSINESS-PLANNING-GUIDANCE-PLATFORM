import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(async () => {
  await api.app.close();
});

const owner = "dev-owner";
const pdf = Buffer.from("%PDF-1.7\nfictional certificate");
const base = (businessId = "demo-biz-a") => `/businesses/${businessId}`;

interface Version {
  id: string;
  fileName: string;
}
interface Evidence {
  id: string;
  versions: Version[];
}
interface Entry {
  item: { status: string };
  requirement: { id: string; title: string; evidenceRules: { id: string }[] };
}

// A published requirement asking for this many pieces of evidence.
async function duty(title: string, count = 1) {
  const source = await api.draft(title);
  await api.requirement(source, {
    title,
    evidenceRules: Array.from({ length: count }, (_, i) => ({
      description: `Demo certificate ${i + 1}`,
      required: true,
    })),
  });
  await api.publish(source.versionId);
  const list = await api.call("get", `${base()}/checklist`, owner);
  return (list.body as Entry[]).find((e) => e.requirement.title === title)!
    .requirement;
}

const statusOf = async (requirementId: string) =>
  (
    (await api.call("get", `${base()}/checklist/${requirementId}`, owner))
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

const created = async (requirementId: string, ruleId: string) =>
  (await upload(requirementId, ruleId).expect(201)).body as Evidence;

const act = (id: string, action: string) =>
  api.call("post", `${base()}/evidence/${id}/${action}`, owner);

describe("uploading", () => {
  it("saves a draft and leaves the requirement as it was", async () => {
    const need = await duty("Upload duty");
    const before = await statusOf(need.id);
    const saved = await created(need.id, need.evidenceRules[0].id);
    expect(saved).not.toHaveProperty("status");
    expect(saved.versions[0].fileName).toBe("certificate.pdf");
    expect(await statusOf(need.id)).toBe(before);
  });

  it("refuses wrong files, details and rules", async () => {
    const need = await duty("Refusing duty");
    const rule = need.evidenceRules[0].id;
    const fake = Buffer.from("MZ not a pdf");
    await upload(need.id, rule, fake).expect(400);
    await upload(need.id, rule, pdf, "run.exe").expect(400);
    await upload(need.id, "some-other-rule").expect(400);
    await upload(need.id, rule, Buffer.alloc(11 * 1024 * 1024)).expect(413);
    await api
      .call("post", `${base()}/evidence`, owner)
      .field("requirementId", need.id)
      .field("details", "not json")
      .attach("file", pdf, "a.pdf")
      .expect(400);
  });

  it("gives a link that downloads the file, and only that link", async () => {
    const need = await duty("Download duty");
    const saved = await created(need.id, need.evidenceRules[0].id);
    const path = `${base()}/evidence/${saved.id}/versions/${saved.versions[0].id}/file`;
    const link = (await api.call("get", path, owner).expect(200)).body as {
      url: string;
      expiresAt: string;
    };
    expect(Date.parse(link.expiresAt)).toBeGreaterThan(Date.now());
    const server = request(api.app.getHttpServer());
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
    const saved = await created(need.id, need.evidenceRules[0].id);
    const own = `${base()}/evidence/${saved.id}`;
    // The same owner's other business cannot see it, and nobody else at all.
    await api
      .call("get", `${base("demo-biz-b")}/evidence/${saved.id}`, owner)
      .expect(404);
    await api
      .call("delete", `${base("demo-biz-b")}/evidence/${saved.id}`, owner)
      .expect(404);
    await api.call("get", own, "dev-other-owner").expect(403);
    for (const token of ["dev-curator", "dev-admin"])
      await api.call("get", own, token).expect(403);
  });

  it("replaces, edits and deletes a draft", async () => {
    const need = await duty("Draft duty");
    const rule = need.evidenceRules[0].id;
    const saved = await created(need.id, rule);
    const own = `${base()}/evidence/${saved.id}`;
    await api
      .call("patch", own, owner)
      .send({ ...details(rule), title: "Renamed" })
      .expect(200);
    const replaced = await act(saved.id, "versions")
      .attach("file", pdf, "newer.pdf")
      .expect(200);
    expect((replaced.body as Evidence).versions).toHaveLength(2);
    await api.call("delete", own, owner).expect(204);
    await api.call("get", own, owner).expect(404);
  });
});

describe("no evidence review", () => {
  it("has no submit, withdraw or review address any more", async () => {
    const need = await duty("No review duty");
    const saved = await created(need.id, need.evidenceRules[0].id);
    for (const action of ["submit", "withdraw"])
      await act(saved.id, action).expect(404);
    for (const token of [owner, "dev-admin", "dev-curator"])
      await api.call("get", "/review/evidence", token).expect(404);
  });

  it("keeps an administrator out of private evidence", async () => {
    const need = await duty("Private from admin");
    const saved = await created(need.id, need.evidenceRules[0].id);
    const own = `${base()}/evidence/${saved.id}`;
    const file = `${own}/versions/${saved.versions[0].id}/file`;
    await api.call("get", `${base()}/evidence`, "dev-admin").expect(403);
    await api.call("get", own, "dev-admin").expect(403);
    await api.call("get", file, "dev-admin").expect(403);
  });

  it("lets the owner confirm and reopen a requirement that asks for evidence", async () => {
    const need = await duty("Owner confirms");
    await created(need.id, need.evidenceRules[0].id);
    const path = `${base()}/checklist/${need.id}`;
    await api.call("post", `${path}/confirm`, owner).expect(200);
    expect(await statusOf(need.id)).toBe("Completed");
    await api.call("post", `${path}/reopen`, owner).expect(200);
    expect(await statusOf(need.id)).toBe("Not started");
  });
});
