import { defineConfig, devices } from "@playwright/test";

const PORT = 3103;

// Tests run against a production build on their own port, so a development
// server on port 3000 is left alone. Evidence review is switched on for W4.
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  fullyParallel: true,
  workers: 3,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/legal`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      // Set here, so your .env.local cannot point these tests at a server.
      NEXT_PUBLIC_API_MODE: "mock",
      NEXT_PUBLIC_TEST_BUILD: "on",
      NEXT_PUBLIC_EVIDENCE_REVIEW: "on",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
  projects: [
    {
      name: "chromium",
      // E2E_CHANNEL=msedge uses an installed Edge instead of a downloaded copy.
      use: { ...devices["Desktop Chrome"], channel: process.env.E2E_CHANNEL },
    },
    // The workflows run everywhere; page scans run once, in Chromium.
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testMatch: /workflows\.spec\.ts/,
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testMatch: /workflows\.spec\.ts/,
    },
  ],
});
