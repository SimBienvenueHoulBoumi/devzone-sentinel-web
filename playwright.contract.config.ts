import { defineConfig } from "@playwright/test";

// Tests de contrat (#225) : la console et le faux serveur face à la sentinelle réelle, à la version épinglée dans
// e2e/contract/versions.env, sur un cluster kwok aux données fixes (e2e/contract/fixtures.yaml).
// Ports distincts de playwright.config.ts : les deux suites peuvent tourner côte à côte.
const MOCK_API_PORT = 4010;
const SENTINEL_PORT = 4020;
const AGENT_READY_PORT = 4021;
const WEB_PORT = 3210;
const EDGE_PORT = 3310;
const env = {
  MOCK_API_PORT: String(MOCK_API_PORT),
  SENTINEL_PORT: String(SENTINEL_PORT),
  AGENT_READY_PORT: String(AGENT_READY_PORT),
  API_PORT: String(SENTINEL_PORT),
  WEB_PORT: String(WEB_PORT),
  EDGE_PORT: String(EDGE_PORT),
  NEXT_TELEMETRY_DISABLED: "1",
};

export default defineConfig({
  testDir: "./e2e/contract/specs",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI
    ? [
        ["list"],
        ["html", { open: "never", outputFolder: "playwright-report/contract" }],
      ]
    : [["list"]],
  outputDir: "test-results/contract",
  use: {
    baseURL: `http://127.0.0.1:${EDGE_PORT}`,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "node e2e/mock-api/server.ts",
      url: `http://127.0.0.1:${MOCK_API_PORT}/api/me`,
      env: { ...env, API_PORT: "" },
      reuseExistingServer: !process.env.CI,
    },
    {
      // Premier lancement : compilation de kwokctl et de la sentinelle, puis binaires Kubernetes de kwok.
      command: "bash e2e/contract/start-sentinel.sh",
      url: `http://127.0.0.1:${SENTINEL_PORT}/healthz`,
      env,
      timeout: 600_000,
      // Arrêt propre : le script supprime le cluster kwok (SIGKILL le laisserait tourner).
      gracefulShutdown: { signal: "SIGTERM", timeout: 30_000 },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "node e2e/contract/agent.ts",
      url: `http://127.0.0.1:${AGENT_READY_PORT}/`,
      env,
      timeout: 60_000,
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
