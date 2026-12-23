// Résistance aux pannes : une route de l'API en erreur ne casse pas la console, l'utilisateur en est informé.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

// Le navigateur signale lui-même la réponse 500 dans sa console : erreur attendue ici.
test.use({ allowedConsoleErrors: [/status of 500/] });

test("applications down: the page says so and recovers on refresh", async ({
  page,
  mock,
}) => {
  await mock.scenario({ failing: ["/api/apps"] });
  await page.goto("/applications");
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.applications") }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toContainText(t("apps.unavailableText"));
  await mock.scenario({ failing: [] });
  await page.getByRole("button", { name: t("supervision.refresh") }).click();
  await expect(
    page.getByRole("table", { name: t("apps.caption") }),
  ).toBeVisible();
});

test("links down: the portal stays usable", async ({ page, mock }) => {
  await mock.scenario({ failing: ["/api/links"] });
  await page.goto("/services");
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.services") }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: t("nav.main") }),
  ).toBeVisible();
});

test("setup down: the console stays closed (safe fallback)", async ({
  page,
  mock,
}) => {
  await mock.scenario({ failing: ["/api/setup"] });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: t("setup.title") }),
  ).toBeVisible();
});
