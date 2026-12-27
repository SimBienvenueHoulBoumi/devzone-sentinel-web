// Infobulle des courbes : elle reste au-dessus du panneau suivant, même quand ses lignes dépassent du sien.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test("a long chart tooltip stays above the next panel", async ({ page }) => {
  // Many namespaces, like a real cluster: the tooltip grows past the bottom of its panel.
  await page.route(/\/api\/metrics\?/, async (route) => {
    const url = new URL(route.request().url());
    const now = Math.floor(Date.now() / 1000);
    const series = Array.from({ length: 18 }, (_, i) => ({
      labels: { name: `namespace-${i}`, scope: "namespace" },
      points: Array.from({ length: 40 }, (_, k) => [
        now - (40 - k) * 90,
        10 + i + (k % 5),
      ]),
    }));
    await route.fulfill({
      json: { metric: url.searchParams.get("metric"), unit: "percent", series },
    });
  });
  await page.setViewportSize({ width: 1440, height: 1400 });
  await page.goto("/ressources");
  await page.getByRole("tab", { name: t("resources.scopeNamespaces") }).click();
  const chart = page
    .getByRole("img")
    .filter({ has: page.locator("polyline, path") })
    .first();
  await expect(chart).toBeVisible();
  const box = (await chart.boundingBox())!;
  for (const f of [0.2, 0.3, 0.4]) {
    await page.mouse.move(box.x + box.width * f, box.y + box.height / 2, {
      steps: 4,
    });
  }
  const tooltip = page.locator("[aria-live=polite].absolute").first();
  await expect(tooltip).toBeVisible();
  const state = await tooltip.evaluate((tip) => {
    // The tooltip ignores the pointer: let elementFromPoint find it for the check only.
    (tip as HTMLElement).style.pointerEvents = "auto";
    const b = tip.getBoundingClientRect();
    const panel = tip.closest("section")!.getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.bottom - 3);
    return { overflows: b.bottom > panel.bottom, onTop: tip.contains(top) };
  });
  expect(state).toEqual({ overflows: true, onTop: true });
});
