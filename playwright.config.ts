import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout de la console (#93) : build de production derrière un relais qui joue l'ingress et le SSO,
// branché sur un faux serveur sentinel aux données fixes. Un seul worker : le scénario du faux serveur est partagé.
const MOCK_API_PORT = 4010;
const WEB_PORT = 3200;
const EDGE_PORT = 3300;
const env = {
  MOCK_API_PORT: String(MOCK_API_PORT),
  WEB_PORT: String(WEB_PORT),
  EDGE_PORT: String(EDGE_PORT),
  NEXT_TELEMETRY_DISABLED: "1",
};

export default defineConfig({
  testDir: "./e2e/specs",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${EDGE_PORT}`,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /responsive\.spec\.ts/,
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testMatch: /responsive\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: "node e2e/mock-api/server.ts",
      url: `http://127.0.0.1:${MOCK_API_PORT}/api/me`,
      env,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "bash e2e/scripts/start-web.sh",
      url: `http://127.0.0.1:${WEB_PORT}/kit`,
      env,
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "node e2e/edge/server.ts",
      url: `http://127.0.0.1:${EDGE_PORT}/kit`,
      env,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
