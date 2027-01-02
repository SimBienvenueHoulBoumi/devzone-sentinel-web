// Choix du cluster géré : depuis la barre haute, gardé d'une page à l'autre, sans mélanger les clusters.
import { expect, test } from "../support/fixtures.ts";
import { moduleText, t } from "../support/i18n.ts";

type Page = import("@playwright/test").Page;
type Entry = Record<string, unknown>;

const NEXUS = moduleText("nexus").title;
const choice = (page: Page) =>
  page.getByRole("banner").getByLabel(t("topbar.cluster"));
const installed = (page: Page) =>
  page.getByRole("region", { name: t("services.installed") });

// Ajoute au cluster de la console (lab-1) un second cluster, lab-2, où seul Nexus est installé.
async function withSecondCluster(page: Page, change: Entry = {}) {
  await page.route(
    (url) => url.pathname === "/api/clusters",
    async (route) => {
      const entries: Entry[] = await (await route.fetch()).json();
      const home = entries.find(({ name }) => name === "lab-1");
      await route.fulfill({
        json: [
          ...entries.filter((entry) => entry !== home),
          { ...home, current: true },
          {
            ...home,
            id: "c2",
            name: "lab-2",
            base: {
              ...(home?.base as Entry),
              allowed: true,
              phase: "done",
              modules: [
                {
                  name: "nexus",
                  sync: "Synced",
                  health: "Healthy",
                  url: "https://nexus.lab-2.example.org/",
                  erasable: true,
                },
              ],
            },
            ...change,
          },
        ],
      });
    },
  );
}

test("another cluster is chosen from the top bar, and stays chosen", async ({
  page,
  mock,
}) => {
  // Nexus is there too: the mock API keeps a single state, and refuses to remove what it does not know.
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      { name: "nexus", sync: "Synced", health: "Healthy", erasable: true },
      {
        name: "gitlab",
        sync: "Synced",
        health: "Healthy",
        url: "https://gitlab.devzone.internal/",
        erasable: true,
      },
    ],
  });
  await withSecondCluster(page);
  await page.goto("/services");
  await expect(choice(page)).toHaveValue("c1");
  await expect(
    installed(page).getByText(t("services.onCluster", { name: "lab-1" })),
  ).toBeVisible();
  await expect(
    installed(page).getByRole("article").filter({ hasText: "GitLab" }),
  ).toBeVisible();

  await choice(page).selectOption("c2");
  await expect(
    installed(page).getByText(t("services.onCluster", { name: "lab-2" })),
  ).toBeVisible();
  // Only the services of that cluster, with their own addresses: no link of the console.
  await expect(installed(page).getByRole("article")).toHaveCount(1);
  await expect(installed(page).getByRole("link").first()).toHaveAttribute(
    "href",
    "https://nexus.lab-2.example.org/",
  );

  await page.reload();
  await expect(choice(page)).toHaveValue("c2");

  // A request goes to the chosen cluster.
  await installed(page)
    .getByRole("button", { name: t("uninstall.label", { service: NEXUS }) })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("uninstall.action") })
    .click();
  await expect
    .poll(async () =>
      (await mock.calls()).some(
        ({ method, path }) =>
          method === "DELETE" &&
          path === "/api/clusters/c2/bootstrap/modules/nexus",
      ),
    )
    .toBe(true);
});

// State of lab-2 alone: the mock API knows a single cluster and ignores the parameter.
const SUPERVISED =
  /^\/api\/(apps|metrics|events|events\/stream|history|repairs)$/;
async function withStateOfSecondCluster(
  page: Page,
  refusal?: { status: number; error: string },
) {
  await page.route(
    (url) =>
      SUPERVISED.test(url.pathname) && url.searchParams.get("cluster") === "c2",
    async (route) => {
      const { pathname } = new URL(route.request().url());
      if (refusal) {
        await route.fulfill({
          status: refusal.status,
          json: { error: refusal.error },
        });
      } else if (pathname === "/api/apps") {
        await route.fulfill({
          json: [
            {
              namespace: "paris",
              name: "billing",
              kind: "StatefulSet",
              healthy: false,
              reason: "CrashLoopBackOff",
              since: new Date().toISOString(),
              repairsLastHour: 0,
              part: "application",
            },
          ],
        });
      } else if (pathname === "/api/metrics") {
        await route.fulfill({
          json: { metric: "cpu", unit: "percent", series: [] },
        });
      } else if (pathname === "/api/events/stream") {
        await route.fulfill({
          contentType: "text/event-stream",
          body: ": open\n\n",
        });
      } else {
        await route.fulfill({ json: [] });
      }
    },
  );
}

test("the supervision follows the chosen cluster", async ({ page }) => {
  await withSecondCluster(page);
  await withStateOfSecondCluster(page);
  await page.goto("/applications");
  const table = page.getByRole("main").getByRole("table");
  await expect(table.getByText("cart").first()).toBeVisible();

  await choice(page).selectOption("c2");
  await expect(table.getByText("billing").first()).toBeVisible();
  await expect(table.getByText("cart")).toHaveCount(0);

  // The health page tells what is wrong there, and offers no repair.
  await page.goto("/sante");
  const main = page.getByRole("main");
  await expect(main.getByText("paris/billing")).toBeVisible();
  await expect(
    main.getByText(t("health.remoteTitle", { name: "lab-2" })),
  ).toBeVisible();
  await expect(main.getByRole("radio")).toHaveCount(0);

  // Home does not offer the services of the console under that name.
  await page.goto("/");
  await expect(main.getByText("paris/billing")).toBeVisible();
  await expect(
    main.getByRole("link", {
      name: t("services.onCluster", { name: "lab-2" }),
    }),
  ).toBeVisible();

  // Back to the cluster of the console: its state, and nothing left of the other.
  await page.goto("/applications");
  await choice(page).selectOption("c1");
  await expect(table.getByText("cart").first()).toBeVisible();
  await expect(table.getByText("billing")).toHaveCount(0);
});

for (const [name, refusal, key] of [
  ["an old agent", { status: 409, error: "agent_too_old" }, "oldTitle"],
  ["a silent agent", { status: 503, error: "unavailable" }, "silentTitle"],
] as const) {
  test.describe(name, () => {
    test.use({ allowedConsoleErrors: [/Failed to load resource/] });
    test("is said, and nothing is shown instead", async ({ page }) => {
      await withSecondCluster(page);
      await withStateOfSecondCluster(page, refusal);
      await page.goto("/applications");
      await choice(page).selectOption("c2");
      await expect(
        page.getByText(t(`clusterChoice.${key}`, { name: "lab-2" })),
      ).toBeVisible();
      await expect(page.getByRole("main").getByRole("table")).toHaveCount(0);
    });
  });
}

test("an offline cluster can be chosen, and nothing is installed elsewhere", async ({
  page,
}) => {
  await withSecondCluster(page, { status: "unreachable" });
  await page.goto("/services");
  await choice(page).selectOption("c2");
  await expect(page.getByText(t("offers.offline")).first()).toBeVisible();
  await expect(installed(page).getByRole("article")).toHaveCount(0);
});

test("the console says that the chosen cluster is gone", async ({
  page,
  baseURL,
}) => {
  await page
    .context()
    .addCookies([{ name: "devzone.cluster", value: "removed", url: baseURL }]);
  await page.goto("/services");
  await expect(page.getByText(t("clusterChoice.lostTitle"))).toBeVisible();
  await choice(page).selectOption("c1");
});

test("another cluster is connected from the same place", async ({ page }) => {
  await page.goto("/services");
  await choice(page).selectOption({ label: t("topbar.connectCluster") });
  await expect(page).toHaveURL(/\/configuration\?connect=1$/);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/configuration$/);
});

test.describe("member", () => {
  test.use({ role: "portal" });
  test("sees no choice of cluster", async ({ page }) => {
    await page.goto("/services");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(choice(page)).toHaveCount(0);
  });
});
