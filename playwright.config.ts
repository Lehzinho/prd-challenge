import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // Removes what the tests create in the dev DB (bookings at E2E_LOCATION, e2e-/photog- users).
  globalSetup: "./e2e/cleanup.ts",
  globalTeardown: "./e2e/cleanup.ts",
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3010" },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run start", url: "http://localhost:3010", reuseExistingServer: true, timeout: 120_000 },
});
