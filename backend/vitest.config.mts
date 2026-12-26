import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// SWC keeps the decorator type information NestJS needs to connect classes.
export default defineConfig({
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    globalSetup: "test/global-setup.ts",
    // The database tests share one database.
    fileParallelism: false,
    // Whatever your .env says: no real model, Legal's test tokens, a made-up secret.
    env: {
      LLM_PROVIDER: "demo",
      AUTH_MODE: "dev",
      JWT_SECRET: "only-for-tests-only-for-tests-only-for-tests",
    },
  },
});
