// Kit graphique : réservé au développement, il n'est jamais servi par l'image de production.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test("the design kit is not served in production", async ({ page }) => {
  await page.goto("/_kit");
  await expect(
    page.getByRole("heading", { level: 1, name: t("notFound.title") }),
  ).toBeVisible();
});
