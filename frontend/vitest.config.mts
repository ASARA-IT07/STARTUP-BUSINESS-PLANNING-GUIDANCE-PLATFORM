import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests of the Legal module (npm run test:legal).
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "node", include: ["src/legal/**/*.test.ts"] },
});
