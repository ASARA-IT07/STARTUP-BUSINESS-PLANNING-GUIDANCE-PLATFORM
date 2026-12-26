import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApi, type Api } from "./api.js";

// Every address the server has is checked, so a new one cannot be forgotten.

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api.app.close());

type Method = "get" | "post" | "put" | "patch" | "delete";
interface Route {
  method: Method;
  path: string;
}

// Open without signing in: the health check, signing up and in, and a download
// link, which carries its own signature.
const PUBLIC = [
  "/health",
  "/api/auth/signup",
  "/api/auth/login",
  "/api/legal/files/{fileId}",
];

function routes(): Route[] {
  const document = SwaggerModule.createDocument(
    api.app,
    new DocumentBuilder().build(),
  );
  return Object.entries(document.paths)
    .filter(([path]) => !PUBLIC.includes(path))
    .flatMap(([path, item]) =>
      Object.keys(item).map((method) => ({ method: method as Method, path })),
    );
}

// Calls every route and lists those that did not answer with `status`.
async function notRefused(list: Route[], status: number, token?: string) {
  const wrong: string[] = [];
  for (const { method, path } of list) {
    const address = path
      .replace("{businessId}", "demo-biz-a")
      .replace(/\{\w+\}/g, "00000000-0000-0000-0000-000000000000");
    const server = request(api.app.getHttpServer());
    const sent = server[method](address);
    if (token) sent.set("Authorization", `Bearer ${token}`);
    const response = await sent;
    if (response.status !== status)
      wrong.push(`${method} ${path}: ${response.status}`);
  }
  return wrong;
}

const under = (prefix: string) =>
  routes().filter((r) => r.path.startsWith(`/api/legal/${prefix}`));

describe("access control on every address", () => {
  it("refuses anyone who is not signed in", async () => {
    expect(routes().length).toBeGreaterThan(60);
    expect(await notRefused(routes(), 401)).toEqual([]);
    expect(await notRefused(routes(), 401, "made-up")).toEqual([]);
  });

  it("refuses another owner and other roles on a business", async () => {
    const list = under("businesses/{businessId}");
    expect(list.length).toBeGreaterThan(30);
    for (const token of ["dev-other-owner", "dev-curator", "dev-admin"])
      expect(await notRefused(list, 403, token)).toEqual([]);
  });

  it("keeps curator addresses for curators", async () => {
    const list = under("curator");
    expect(list.length).toBeGreaterThan(10);
    for (const token of ["dev-owner", "dev-admin"])
      expect(await notRefused(list, 403, token)).toEqual([]);
  });

  it("keeps review addresses for administrators", async () => {
    const list = under("review");
    expect(list.length).toBeGreaterThan(10);
    for (const token of ["dev-owner", "dev-curator"])
      expect(await notRefused(list, 403, token)).toEqual([]);
  });

  it("gives no file without a good signature", async () => {
    const response = await request(api.app.getHttpServer()).get(
      "/api/legal/files/00000000-0000-0000-0000-000000000000?expires=9999999999&signature=guess",
    );
    expect([403, 404]).toContain(response.status);
  });
});

describe("security headers", () => {
  it("are sent with every answer", async () => {
    const response = await request(api.app.getHttpServer()).get("/health");
    expect(response.headers).toMatchObject({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "no-referrer",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
    });
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });

  it("leave the API description page working", async () => {
    const response = await request(api.app.getHttpServer())
      .get("/api/docs")
      .redirects(1);
    expect(response.status).toBe(200);
    expect(response.headers["content-security-policy"]).toBeUndefined();
  });
});
