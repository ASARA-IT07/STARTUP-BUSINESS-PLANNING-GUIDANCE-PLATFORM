import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

const good = {
  DATABASE_URL: "postgresql://user:secret@127.0.0.1:5433/legal",
  REDIS_URL: "redis://127.0.0.1:6379",
};

describe("settings", () => {
  it("accepts complete settings and defaults the port", () => {
    expect(parseEnv(good)).toEqual({ ...good, PORT: 4000 });
  });

  it("names every missing setting", () => {
    expect(() => parseEnv({})).toThrow("DATABASE_URL, REDIS_URL");
  });

  it("rejects a wrong port or address", () => {
    expect(() => parseEnv({ ...good, PORT: "abc" })).toThrow("PORT");
    expect(() => parseEnv({ ...good, REDIS_URL: "http://x" })).toThrow(
      "REDIS_URL",
    );
  });

  it("never repeats a value in the error", () => {
    const bad = { ...good, DATABASE_URL: "mysql://user:secret@host/db" };
    expect(() => parseEnv(bad)).toThrow(/^(?!.*secret)/);
  });
});
