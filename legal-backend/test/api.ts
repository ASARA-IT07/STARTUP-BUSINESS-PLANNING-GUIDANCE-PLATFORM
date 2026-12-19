import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { setUpApp } from "../src/app.setup.js";
import { ENV } from "../src/config/config.module.js";
import { loadEnv } from "../src/config/env.js";
import { testDatabaseUrl } from "./global-setup.js";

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
export async function startApi() {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue({
      ...loadEnv(),
      DATABASE_URL: testDatabaseUrl("legal_test_api"),
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  setUpApp(app);
  await app.init();

  const call = (
    method: "get" | "post" | "put",
    path: string,
    token: string,
  ) => {
    const server = request(app.getHttpServer());
    const sent = server[method](`/api/legal${path}`);
    return sent.set("Authorization", `Bearer ${token}`);
  };
  const curator = "dev-curator";
  const reviewer = "dev-reviewer";

  // A source with one part and one section, still a draft.
  async function draft(title: string, token = curator) {
    const source = await call("post", "/curator/sources", token)
      .send({ ...details, title })
      .expect(201);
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

  return { app, call, draft, publish, curator, reviewer };
}

export type Api = Awaited<ReturnType<typeof startApi>>;
