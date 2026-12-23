// Résistance aux pannes : une route de l'API en erreur ne casse pas la console, l'utilisateur en est informé.
import { expect, test } from "../support/fixtures.ts";

// Le navigateur signale lui-même la réponse 500 dans sa console : erreur attendue ici.
test.use({ allowedConsoleErrors: [/status of 500/] });

test("applications down: the page says so and recovers on refresh", async ({
  page,
  mock,
}) => {
  await mock.scenario({ failing: ["/api/apps"] });
  await page.goto("/applications");
  await expect(
    page.getByRole("heading", { level: 1, name: "Applications" }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toContainText(
    /erreur|impossible|indisponible/i,
  );
  await mock.scenario({ failing: [] });
  await page.getByRole("button", { name: "Actualiser" }).click();
  await expect(
    page.getByRole("table", { name: "Applications supervisées" }),
  ).toBeVisible();
});

test("links down: the portal stays usable", async ({ page, mock }) => {
  await mock.scenario({ failing: ["/api/links"] });
  await page.goto("/services");
  await expect(
    page.getByRole("heading", { level: 1, name: "Services" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Navigation principale" }),
  ).toBeVisible();
});

test("setup down: the console stays closed (safe fallback)", async ({
  page,
  mock,
}) => {
  await mock.scenario({ failing: ["/api/setup"] });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Connecter votre cluster" }),
  ).toBeVisible();
});
