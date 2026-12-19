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
    // Tests never call a real model, whatever your .env says.
    env: { LLM_PROVIDER: "demo" },
  },
});
