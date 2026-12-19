import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  requirementBody,
  sections,
  startApi,
  type Api,
  type SavedRequirement,
} from "./api.js";

// Needs the containers: docker compose up -d --wait
let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

interface Detail {
  provisions: { id: string; versionId: string; kind: string }[];
  requirements: (SavedRequirement & { versionId: string })[];
}
const read = async (sourceId: string) =>
  (await api.call("get", `/curator/sources/${sourceId}`, api.curator))
    .body as Detail;

const amend = async (sourceId: string) =>
  (
    (
      await api
        .call("post", `/curator/sources/${sourceId}/versions`, api.curator)
        .expect(201)
    ).body as { versionId: string }
  ).versionId;

const rule = { description: "Demo certificate", required: true };

describe("curator requirements", () => {
  it("saves, edits and keeps evidence rule ids", async () => {
    const source = await api.draft("Rules (fictional)");
    const saved = await api.requirement(source, { evidenceRules: [rule] });
    expect(saved.basedOn).toBeNull();
    expect(saved.citations[0].label).toBe("Rules (fictional), s. 1");

    const edited = await api
      .call(
        "put",
        `/curator/versions/${source.versionId}/requirements/${saved.id}`,
        api.curator,
      )
      .send({
        ...requirementBody(saved.citations[0].provisionId),
        title: "Renamed",
        evidenceRules: [
          { ...rule, id: saved.evidenceRules[0].id, description: "New words" },
          { ...rule, id: "made-up" },
        ],
      })
      .expect(200);
    const rules = (edited.body as SavedRequirement).evidenceRules;
    expect(rules.map((r) => r.id)).toContain(saved.evidenceRules[0].id);
    expect(rules.map((r) => r.id)).not.toContain("made-up");
  });

  it("refuses a citation from elsewhere and a date without one", async () => {
    const mine = await api.draft("Mine (fictional)");
    const other = await api.draft("Other (fictional)");
    const foreign = (await read(other.sourceId)).provisions.find(
      (p) => p.kind === "section",
    )!;
    const own = (await read(mine.sourceId)).provisions.find(
      (p) => p.kind === "section",
    )!;
    const path = `/curator/versions/${mine.versionId}/requirements`;
    const post = (body: object) =>
      api.call("post", path, api.curator).send(body);
    await post(requirementBody(foreign.id)).expect(400);
    await post({
      ...requirementBody(own.id),
      dateRule: {
        daysAfter: 30,
        anchorFact: "registeredOn",
        provisionId: foreign.id,
      },
    }).expect(400);
    await post({
      ...requirementBody(own.id),
      applicabilityRule: { allOf: [{ fact: "shoeSize", equals: "9" }] },
    }).expect(400);
  });

  it("will not remove a cited section, or edit once submitted", async () => {
    const source = await api.draft("Cited (fictional)");
    const saved = await api.requirement(source, {});
    const base = `/curator/versions/${source.versionId}`;
    await api
      .call("put", `${base}/provisions`, api.curator)
      .send(sections("x"))
      .expect(409);
    await api.call("post", `${base}/submit`, api.curator).expect(204);
    await api
      .call("delete", `/curator/requirements/${saved.id}`, api.curator)
      .expect(409);
    const review = await api
      .call("get", `/review/versions/${source.versionId}`, api.reviewer)
      .expect(200);
    expect((review.body as Detail).requirements).toHaveLength(1);
  });

  it("copies requirements into an amendment", async () => {
    const source = await api.draft("Copied (fictional)");
    await api.requirement(source, { evidenceRules: [rule] });
    await api.publish(source.versionId);
    const next = await amend(source.sourceId);
    const [first, copy] = (await read(source.sourceId)).requirements.sort(
      (a) => (a.versionId === source.versionId ? -1 : 1),
    );
    expect(copy.versionId).toBe(next);
    expect(copy.basedOn).not.toBeNull();
    expect(copy.evidenceRules[0].id).toBe(first.evidenceRules[0].id);
    expect(copy.citations[0].provisionId).not.toBe(
      first.citations[0].provisionId,
    );
    await api
      .call("delete", `/curator/requirements/${copy.id}`, api.curator)
      .expect(204);
    expect((await read(source.sourceId)).requirements).toHaveLength(1);
  });

  it("is closed to other roles", async () => {
    for (const token of ["dev-owner", api.reviewer]) {
      await api.call("get", "/curator/requirement-options", token).expect(403);
    }
  });
});
