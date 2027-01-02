import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A normal build and a signed-in account: no test settings.
const EMAIL = "nimal@example.com";
let calls: { url: string; init: RequestInit }[];
let replies: Record<string, () => Response>;

function storage(rows: Record<string, string>) {
  return {
    getItem: (key: string) => rows[key] ?? null,
    setItem: (key: string, value: string) => void (rows[key] = value),
    removeItem: (key: string) => void delete rows[key],
  };
}
const answers = { journey: "planning", sell: "food" };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  const progress = { answers, currentId: "team" };
  vi.stubGlobal("window", {
    localStorage: storage({
      "asara-session": EMAIL,
      [`asara-onboarding:${EMAIL}`]: JSON.stringify(progress),
    }),
    sessionStorage: storage({ "asara-access-token": "real-token" }),
    dispatchEvent: vi.fn(),
  });
  calls = [];
  replies = {};
  vi.stubGlobal("fetch", (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    const path = `${init.method ?? "GET"} ${new URL(url).pathname}`;
    return Promise.resolve(replies[path]?.() ?? json({}, 404));
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a signed-in account", () => {
  it("always uses the server, with its own login and the server's roles", async () => {
    replies["GET /api/legal/me"] = () =>
      json({ userId: "u1", roles: ["CURATOR", "GUEST"] });
    const { services } = await import("@/legal/services");
    expect(await services.account.getRoles()).toEqual(["CURATOR"]);
    expect(calls[0].init.headers).toMatchObject({
      Authorization: "Bearer real-token",
    });
  });

  it("is asked to log in again when the server refuses the login", async () => {
    replies["GET /api/legal/me"] = () => json({ message: "Sign in." }, 401);
    const { services } = await import("@/legal/services");
    await expect(services.account.getRoles()).rejects.toThrow("Sign in.");
    const { getAccessToken, getSession } =
      await import("@/lib/onboarding/session");
    expect(getAccessToken()).toBeFalsy();
    expect(getSession()).toBe(EMAIL);
    expect(window.dispatchEvent).toHaveBeenCalled();
  });
});

describe("the questionnaire answers", () => {
  const PUT = "PUT /api/onboarding/progress";
  const GET = "GET /api/onboarding/progress";
  const sent = () => calls.filter((call) => call.init.method === "PUT");
  const list = async () =>
    (await import("@/legal/services")).services.business.listBusinesses();

  beforeEach(() => {
    replies["GET /api/legal/businesses"] = () => json([]);
    replies[PUT] = () => json({});
  });

  it("reach the server before Legal asks what applies", async () => {
    await list();
    expect(JSON.parse(String(sent()[0].init.body))).toEqual({
      answers,
      currentId: "team",
      completed: false,
    });
    expect(calls.at(-1)!.url).toMatch(/\/api\/legal\/businesses$/);
  });

  it("are not sent again when the server has them", async () => {
    replies[GET] = () =>
      json({
        answers: { sell: "food", journey: "planning" },
        currentId: "team",
        completed: false,
      });
    await list();
    expect(sent()).toEqual([]);
  });

  it("do not stop Legal from opening when they cannot be saved", async () => {
    replies[PUT] = () => json({ message: "No" }, 500);
    expect(await list()).toEqual([]);
  });
});
