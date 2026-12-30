import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

const good = {
  DATABASE_URL: "postgresql://user:secret@127.0.0.1:5433/legal",
  REDIS_URL: "redis://127.0.0.1:6379",
  AUTH_MODE: "dev",
  JWT_SECRET: "a-made-up-secret-of-more-than-32-characters",
};

describe("settings", () => {
  it("accepts complete settings and fills in the defaults", () => {
    expect(parseEnv(good)).toEqual({
      ...good,
      PORT: 4000,
      HOST: "127.0.0.1",
      JWT_TTL: "12h",
      FILE_STORAGE_DIR: "storage",
      ASSISTANT_PER_MINUTE: 10,
      ASSISTANT_PER_DAY: 100,
      LLM_PROVIDER: "demo",
      GEMINI_MODEL: "gemini-3.5-flash-lite",
      GEMINI_EMBEDDING_MODEL: "gemini-embedding-001",
      OPENAI_MODEL: "gpt-6-luna",
      OPENAI_EMBEDDING_MODEL: "text-embedding-3-small",
      ASSISTANT_MIN_SIMILARITY: 0.65,
      FRONTEND_ORIGINS: "http://localhost:3000,http://127.0.0.1:3000",
    });
  });

  it("needs the chosen provider's key", () => {
    expect(() => parseEnv({ ...good, LLM_PROVIDER: "gemini" })).toThrow(
      "GEMINI_API_KEY",
    );
  });

  it("refuses the stand-in sign-in in production", () => {
    expect(() => parseEnv({ ...good, NODE_ENV: "production" })).toThrow(
      "AUTH_MODE",
    );
  });

  it("accepts real accounts in production", () => {
    const env = { ...good, NODE_ENV: "production", AUTH_MODE: "platform" };
    expect(parseEnv(env).AUTH_MODE).toBe("platform");
  });

  it("refuses a short, missing or example secret, and a wrong duration", () => {
    for (const JWT_SECRET of [
      undefined,
      "short",
      "replace-with-output-of-openssl-rand-base64-32",
    ])
      expect(() => parseEnv({ ...good, JWT_SECRET })).toThrow("JWT_SECRET");
    expect(() => parseEnv({ ...good, JWT_TTL: "12" })).toThrow("JWT_TTL");
  });

  it("names every missing setting", () => {
    expect(() => parseEnv({})).toThrow(
      "DATABASE_URL, REDIS_URL, AUTH_MODE, JWT_SECRET",
    );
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
