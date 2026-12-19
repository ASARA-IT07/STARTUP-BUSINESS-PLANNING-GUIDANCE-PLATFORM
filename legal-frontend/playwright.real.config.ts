import { defineConfig, devices } from "@playwright/test";

// The workflows against the real backend and a throwaway database. Needs Docker
// Desktop running. Its own ports, so your "npm run dev" servers can stay open.
const PORT = 3104;
const API = "http://127.0.0.1:4103";

export default defineConfig({
  testDir: "./e2e-real",
  outputDir: "./test-results",
  timeout: 90_000,
  // Every test changes the same database, so they run one at a time.
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: [
    {
      command: "npm run build && npx tsx scripts/e2e-server.ts",
      cwd: "../legal-backend",
      url: `${API}/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        PORT: "4103",
        FRONTEND_ORIGINS: `http://localhost:${PORT}`,
      },
    },
    {
      command: `npm run build && npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}/legal`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        NEXT_PUBLIC_API_MODE: "http",
        NEXT_PUBLIC_API_URL: API,
        NEXT_PUBLIC_TEST_BUILD: "on",
        NEXT_PUBLIC_EVIDENCE_REVIEW: "on",
        // So the Docker demo's sign-in switcher is tested too.
        NEXT_PUBLIC_DEMO_SIGN_IN: "on",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
  projects: [
    {
      name: "chromium",
      // E2E_CHANNEL=msedge uses an installed Edge instead of a downloaded copy.
      use: { ...devices["Desktop Chrome"], channel: process.env.E2E_CHANNEL },
    },
  ],
});
