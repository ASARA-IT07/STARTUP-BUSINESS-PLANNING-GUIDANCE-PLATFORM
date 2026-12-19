import "reflect-metadata";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { setUpApp } from "../src/app.setup.js";
import { ENV } from "../src/config/config.module.js";
import { loadEnv, type Env } from "../src/config/env.js";
import { testDatabaseUrl } from "./global-setup.js";

export const officialPdf = Buffer.from("%PDF-1.7\nfictional official text");

// Fictional.
export const details = {
  title: "Demo Trading Act (fictional)",
  type: "Act",
  authority: "Demo Authority (fictional)",
  officialRef: "DEMO-1",
  category: "Demo",
  officialUrl: "",
  enactmentDate: "2025-01-01",
  effectiveDate: "2025-06-01",
};

export const sections = (text: string) => [
  {
    id: "new-part",
    parentId: null,
    kind: "part",
    number: "1",
    heading: "Demo part",
    text: "",
  },
  {
    id: "new-section",
    parentId: "new-part",
    kind: "section",
    number: "1",
    heading: "Demo duty",
    text,
  },
];

// The whole server against the API test database, with short ways to call it.
// `fakes` stand in for parts of the server, such as the model.
export async function startApi(
  overrides: Partial<Env> = {},
  fakes: [object, unknown][] = [],
) {
  const builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue({
      ...loadEnv(),
      DATABASE_URL: testDatabaseUrl("legal_test_api"),
      EVIDENCE_REVIEW: "off",
      // High, so only the rate limit test meets the limit.
      ASSISTANT_PER_MINUTE: 1000,
      ASSISTANT_PER_DAY: 100000,
      // Outside the project, so tests never mix with your own uploads.
      FILE_STORAGE_DIR: join(tmpdir(), "nova-legal-test-files"),
      ...overrides,
    });
  for (const [token, value] of fakes)
    builder.overrideProvider(token as never).useValue(value);
  const module = await builder.compile();
  const app: INestApplication = module.createNestApplication();
  setUpApp(app);
  await app.init();

  const call = (
    method: "get" | "post" | "put" | "patch" | "delete",
    path: string,
    token: string,
  ) => {
    const server = request(app.getHttpServer());
    const sent = server[method](`/api/legal${path}`);
    return sent.set("Authorization", `Bearer ${token}`);
  };
  const curator = "dev-curator";
  const reviewer = "dev-reviewer";

  const create = (changes: object = {}, token = curator) =>
    call("post", "/curator/sources", token)
      .field("details", JSON.stringify({ ...details, ...changes }))
      .attach("file", officialPdf, "official.pdf");

  const attach = (versionId: string, token = curator) =>
    call("put", `/curator/versions/${versionId}/file`, token).attach(
      "file",
      officialPdf,
      "official.pdf",
    );

  // A source with one part and one section, still a draft.
  async function draft(title: string, token = curator) {
    const source = await create({ title }, token).expect(201);
    const sourceId = (source.body as { id: string }).id;
    const found = await call("get", `/curator/sources/${sourceId}`, token);
    const versionId = (found.body as { versions: { id: string }[] }).versions[0]
      .id;
    await call("put", `/curator/versions/${versionId}/provisions`, token)
      .send(sections(`Text of ${title}`))
      .expect(204);
    return { sourceId, versionId };
  }

  async function publish(versionId: string) {
    // An amendment starts without its PDF.
    await attach(versionId).expect(204);
    await call("post", `/curator/versions/${versionId}/submit`, curator).expect(
      204,
    );
    for (const step of ["start", "approve"])
      await call(
        "post",
        `/review/versions/${versionId}/${step}`,
        reviewer,
      ).expect(204);
    await call("post", `/review/versions/${versionId}/publish`, reviewer)
      .send({ effectiveFrom: "2026-01-01", previous: "Superseded" })
      .expect(204);
  }

  // A requirement in a draft version, citing its section.
  async function requirement(
    { sourceId, versionId }: { sourceId: string; versionId: string },
    changes: object,
  ) {
    const found = await call("get", `/curator/sources/${sourceId}`, curator);
    const section = (
      found.body as {
        provisions: { id: string; versionId: string; kind: string }[];
      }
    ).provisions.find(
      (p) => p.versionId === versionId && p.kind === "section",
    )!;
    const saved = await call(
      "post",
      `/curator/versions/${versionId}/requirements`,
      curator,
    )
      .send({ ...requirementBody(section.id), ...changes })
      .expect(201);
    return saved.body as SavedRequirement;
  }

  return {
    app,
    call,
    create,
    attach,
    draft,
    publish,
    requirement,
    curator,
    reviewer,
  };
}

export type Api = Awaited<ReturnType<typeof startApi>>;

export interface SavedRequirement {
  id: string;
  basedOn: string | null;
  citations: { provisionId: string; label: string }[];
  evidenceRules: { id: string; description: string; required: boolean }[];
}

// Fictional.
export const requirementBody = (provisionId: string) => ({
  title: "Demo permit (fictional)",
  category: "Demo",
  explanation: "A made-up duty for testing.",
  applicabilityRule: { allOf: [] as { fact: string; equals: string }[] },
  evidenceRules: [] as object[],
  dateRule: null as object | null,
  provisionIds: [provisionId],
});
