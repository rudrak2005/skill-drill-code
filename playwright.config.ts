import { defineConfig } from "@playwright/test";

/**
 * Day 30 Phase 2 gate browser checks.
 * The tests mock API calls, so neither a real database nor the judge worker is needed.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "list",
  timeout: 30_000,
  expect: { timeout: 8_000 },
  outputDir: "test-results/day30",
  use: {
    baseURL: "http://localhost:3100",
    browserName: "chromium",
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "pnpm --filter web exec next dev -p 3100",
    url: "http://localhost:3100/problems",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_API_BASE_URL: "http://localhost:3100/api/v1",
    },
  },
});


