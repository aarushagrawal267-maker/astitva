import { defineConfig, devices } from "@playwright/test";

// End-to-end tests (spec §19.1). Two targets:
//   - default: the production build of this checkout, started with `next start`
//     (run `pnpm build` first; CI does);
//   - E2E_BASE_URL set: an already deployed URL (Vercel preview or staging).
//     No local server is started. VERCEL_AUTOMATION_BYPASS_SECRET, if set, is
//     sent so protected deployments can be reached.
const isCI = Boolean(process.env["CI"]);
const port = Number(process.env["E2E_PORT"] ?? 3100);
const externalBaseURL = process.env["E2E_BASE_URL"];
const bypass = process.env["VERCEL_AUTOMATION_BYPASS_SECRET"];

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  // Spec files share the seeded database; E2E_WORKERS=1 serialises them when
  // investigating an order-dependent failure.
  ...(process.env["E2E_WORKERS"] ? { workers: Number(process.env["E2E_WORKERS"]) } : {}),
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }], ["list"]] : [["list"]],
  use: {
    baseURL: externalBaseURL ?? `http://localhost:${port}`,
    trace: isCI ? "retain-on-failure" : "off",
    screenshot: "only-on-failure",
    ...(bypass
      ? { extraHTTPHeaders: { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" } }
      : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  ...(externalBaseURL
    ? {}
    : {
        webServer: {
          command: `pnpm exec next start -p ${port}`,
          port,
          reuseExistingServer: !isCI,
          timeout: 120000,
        },
      }),
});
