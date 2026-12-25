import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the built static site (served by wrangler, like production) and the API Worker
 * on the local Workers runtime with a seeded local D1 database:
 *   pnpm --filter @mihrab/api db:local:reset && pnpm --filter @mihrab/website build && pnpm test:e2e
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4321",
    trace: "retain-on-failure",
    // The first-visit tours are off, except in their own tests (tour.spec.ts).
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://localhost:4321",
          localStorage: [{ name: "kunuz:v1:tour", value: JSON.stringify({ off: true }) }],
        },
      ],
    },
    ...(process.env.PW_CHROMIUM_PATH
      ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } }
      : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "pnpm --filter @mihrab/api dev",
      url: "http://localhost:8787/v1/health",
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      // Serve dist/ on the Workers static-assets runtime (same routing and _headers as production).
      command: "pnpm exec wrangler dev --port 4321",
      url: "http://localhost:4321/ar",
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
