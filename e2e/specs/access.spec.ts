// Droits : ce que chaque rôle voit, et ce qui lui est refusé.
import { expect, openAccountMenu, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

const SUPERVISION_PAGES = [
  "/applications",
  "/ressources",
  "/sante",
  "/activite",
  "/configuration",
  "/membres",
];

test.describe("portal role", () => {
  test.use({ role: "portal" });

  test("navigation offers only the portal pages", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: t("nav.main") });
    await expect(nav.getByRole("link")).toHaveText([
      t("nav.home"),
      t("nav.services"),
    ]);
  });

  test("home shows the services without supervision panels", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: t("nav.home") }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: t("nav.services") }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: t("home.platformState") }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: t("home.latestAlerts") }),
    ).toHaveCount(0);
  });

  for (const path of SUPERVISION_PAGES) {
    test(`supervision page ${path} is denied`, async ({ page }) => {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: t("common.accessDenied") }),
      ).toBeVisible();
      await expect(page.getByText(t("common.accessDeniedText"))).toBeVisible();
    });
  }

  test("account menu lists the session rights", async ({ page }) => {
    await page.goto("/");
    await openAccountMenu(page);
    await expect(
      page.getByText(
        t("topbar.servicesRight", { state: t("topbar.grantedM") }),
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        t("topbar.supervisionRight", { state: t("topbar.deniedF") }),
      ),
    ).toBeVisible();
  });
});

test.describe("superadmin role", () => {
  test.use({ role: "portal,superadmin" });

  test("navigation offers every page", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: t("nav.main") });
    await expect(nav.getByRole("link")).toHaveText([
      t("nav.home"),
      t("nav.services"),
      t("nav.health"),
      t("nav.applications"),
      t("appDetail.tabResources"),
      t("nav.activity"),
      t("nav.members"),
      t("nav.configuration"),
    ]);
  });

  test("account menu grants both rights", async ({ page }) => {
    await page.goto("/");
    await openAccountMenu(page);
    await expect(
      page.getByText(
        t("topbar.servicesRight", { state: t("topbar.grantedM") }),
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        t("topbar.supervisionRight", { state: t("topbar.grantedF") }),
      ),
    ).toBeVisible();
  });

  test("the API receives the groups set by the SSO", async ({ page, mock }) => {
    await page.goto("/applications");
    await expect(
      page.getByRole("table", { name: t("apps.caption") }),
    ).toBeVisible();
    const apps = (await mock.calls()).filter(
      (call) => call.path === "/api/apps",
    );
    expect(apps.length).toBeGreaterThan(0);
    for (const call of apps)
      expect(call.groups).toEqual(["portal", "superadmin"]);
  });
});

test.describe("no role", () => {
  test.use({ role: "none" });

  test("the console stays closed with a message for the administrator", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: t("setup.title") }),
    ).toBeVisible();
    await expect(page.getByText(t("setup.configRequiredText"))).toBeVisible();
    await expect(
      page.getByRole("form", { name: t("clusters.connect") }),
    ).toHaveCount(0);
  });
});
