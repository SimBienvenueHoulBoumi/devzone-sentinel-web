// Affichage mobile (projet « mobile ») : menu repliable et pages lisibles sur un petit écran.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test("the menu opens from the top bar and leads to a page", async ({
  page,
}) => {
  await page.goto("/");
  await expect(async () => {
    await page
      .getByRole("button", { name: t("nav.open") })
      .click({ timeout: 1_000 });
    await expect(
      page
        .getByRole("navigation", { name: t("nav.main") })
        .getByRole("link", { name: t("nav.applications") }),
    ).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await page
    .getByRole("navigation", { name: t("nav.main") })
    .getByRole("link", { name: t("nav.applications") })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.applications") }),
  ).toBeVisible();
});

test("no page scrolls sideways", async ({ page }) => {
  for (const path of [
    "/",
    "/services",
    "/sante",
    "/applications",
    "/ressources",
    "/activite",
    "/configuration",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
  }
});
