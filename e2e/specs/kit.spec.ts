// Kit graphique : la page de référence des composants s'affiche à son adresse publique.
import { expect, test } from "../support/fixtures.ts";

test("the design kit answers at /_kit", async ({ page }) => {
  await page.goto("/_kit");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button").first()).toBeVisible();
});
