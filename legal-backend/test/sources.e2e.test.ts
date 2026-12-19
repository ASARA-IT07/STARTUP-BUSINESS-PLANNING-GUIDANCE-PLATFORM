import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { details, officialPdf, sections, startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

interface Detail {
  versions: { id: string; status: string; revision: number }[];
  provisions: { id: string; parentId: string | null; text: string }[];
}
const read = async (sourceId: string) => {
  const found = await api.call(
    "get",
    `/curator/sources/${sourceId}`,
    api.curator,
  );
  return found.body as Detail;
};

// Enough extra sections to pass the 100 KB default limit.
const many = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `extra-${i}`,
    parentId: null,
    kind: "section",
    number: `${i + 2}`,
    heading: "Demo",
    text: "word ".repeat(600),
  }));

describe("curator sources", () => {
  it("is closed to other roles", async () => {
    for (const token of ["dev-owner", api.reviewer, "dev-compliance"]) {
      await api.call("get", "/curator/sources", token).expect(403);
      await api.create({}, token).expect(403);
    }
  });

  it("refuses wrong details", async () => {
    for (const wrong of [
      { title: " " },
      { effectiveDate: "2024-01-01" },
      { officialUrl: "javascript:alert(1)" },
    ])
      await api.create(wrong).expect(400);
  });

  it("needs a real PDF", async () => {
    const send = () =>
      api
        .call("post", "/curator/sources", api.curator)
        .field("details", JSON.stringify(details));
    await send().expect(400);
    await send().attach("file", Buffer.from("MZ"), "a.pdf").expect(400);
    await send().attach("file", Buffer.from("%PDF-"), "a.docx").expect(400);
  });

  it("will not submit an amendment until its PDF is uploaded", async () => {
    const { sourceId, versionId } = await api.draft("Amend PDF (fictional)");
    await api.publish(versionId);
    const started = await api
      .call("post", `/curator/sources/${sourceId}/versions`, api.curator)
      .expect(201);
    const next = (started.body as { versionId: string }).versionId;
    const fileName = async () =>
      (
        (await api.call("get", `/curator/sources/${sourceId}`, api.curator))
          .body as { source: { fileName: string | null } }
      ).source.fileName;
    const submit = () =>
      api.call("post", `/curator/versions/${next}/submit`, api.curator);

    expect(await fileName()).toBeNull();
    await submit().expect(400);
    await api.attach(next).expect(204);
    // Replacing it is fine while it is a draft.
    await api.attach(next).expect(204);
    expect(await fileName()).toBe("official.pdf");
    await submit().expect(204);
    await api.attach(next).expect(409);
    await api.attach(versionId).expect(409);

    const link = await api
      .call("get", `/review/versions/${next}/file`, api.reviewer)
      .expect(200);
    const file = await request(api.app.getHttpServer())
      .get((link.body as { url: string }).url)
      .expect(200);
    expect(file.body).toEqual(officialPdf);
  });

  it("starts a demo draft and keeps section ids when edited", async () => {
    const { sourceId, versionId } = await api.draft("Edit me (fictional)");
    const before = await read(sourceId);
    expect(before.versions[0]).toMatchObject({ status: "Draft", revision: 2 });
    const [part, section] = before.provisions;
    expect(section.parentId).toBe(part.id);

    await api
      .call("put", `/curator/versions/${versionId}/provisions`, api.curator)
      .send([part, { ...section, text: "Changed" }])
      .expect(204);
    const after = await read(sourceId);
    expect(after.provisions.map((p) => p.id)).toEqual([part.id, section.id]);
    expect(after.provisions[1].text).toBe("Changed");
  });

  it("accepts a long law", async () => {
    const { versionId } = await api.draft("Long (fictional)");
    await api
      .call("put", `/curator/versions/${versionId}/provisions`, api.curator)
      .send([...sections("Demo"), ...many(40)])
      .expect(204);
  });

  it("refuses to submit a section without text", async () => {
    const { sourceId, versionId } = await api.draft("Empty (fictional)");
    await api
      .call("put", `/curator/versions/${versionId}/provisions`, api.curator)
      .send(sections(""))
      .expect(204);
    await api
      .call("post", `/curator/versions/${versionId}/submit`, api.curator)
      .expect(400);
    // The refusal left it a draft.
    expect((await read(sourceId)).versions[0].status).toBe("Draft");
  });

  it("locks a submitted version until it is withdrawn", async () => {
    const { sourceId, versionId } = await api.draft("Lock (fictional)");
    const path = `/curator/versions/${versionId}`;
    await api.call("post", `${path}/submit`, api.curator).expect(204);
    await api
      .call("put", `${path}/provisions`, api.curator)
      .send(sections("x"))
      .expect(409);
    await api
      .call("put", `/curator/sources/${sourceId}`, api.curator)
      .send(details)
      .expect(409);
    await api.call("post", `${path}/submit`, api.curator).expect(409);
    await api.call("post", `${path}/withdraw`, api.curator).expect(204);
    await api
      .call("put", `/curator/sources/${sourceId}`, api.curator)
      .send(details)
      .expect(200);
  });

  it("answers 404 for ids that do not exist", async () => {
    for (const id of ["nope", "00000000-0000-0000-0000-000000000000"]) {
      await api.call("get", `/curator/sources/${id}`, api.curator).expect(404);
      await api
        .call("post", `/curator/versions/${id}/submit`, api.curator)
        .expect(404);
    }
  });
});
