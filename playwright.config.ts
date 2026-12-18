import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:1428";

export default defineConfig({
  testDir: "./tests/browser",
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "pnpm dev --host 127.0.0.1 --port 1428",
    url: baseURL,
    env: { BASILICO_DISABLE_UPDATE_CHECK: "1" },
  },
});
