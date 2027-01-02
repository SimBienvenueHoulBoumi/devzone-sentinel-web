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

test("a page that only reads the cluster of the console says so", async ({
  page,
}) => {
  await withSecondCluster(page);
  await page.goto("/applications");
  const notice = page.getByText(
    t("clusterChoice.hostTitle", { name: "lab-1" }),
  );
  await expect(choice(page)).toHaveValue("c1");
  await expect(notice).toHaveCount(0);
  await choice(page).selectOption("c2");
  await expect(notice).toBeVisible();
  await page.goto("/services");
  await expect(choice(page)).toHaveValue("c2");
  await expect(notice).toHaveCount(0);
});

test("an offline cluster can be chosen, and nothing is installed elsewhere", async ({
  page,
}) => {
  await withSecondCluster(page, { status: "unreachable" });
  await page.goto("/services");
  await choice(page).selectOption("c2");
  await expect(page.getByText(t("offers.offline")).first()).toBeVisible();
  await expect(installed(page).getByRole("article")).toHaveCount(0);
});

test("the console says that the chosen cluster is gone", async ({ page }) => {
  await page.addInitScript(() =>
    window.localStorage.setItem("devzone.cluster", "removed"),
  );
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
