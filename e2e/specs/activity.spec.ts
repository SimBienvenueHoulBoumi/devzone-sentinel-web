// Activité : chronologie des événements et des réparations, filtres, et arrivée d'un événement en direct.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

const timeline = (page: import("@playwright/test").Page) =>
  page.getByRole("log", { name: t("activity.timeline") });

test.beforeEach(async ({ page }) => {
  await page.goto("/activite");
  await expect(timeline(page).getByRole("listitem")).toHaveCount(5);
});

test("events and repairs share one timeline, newest first", async ({
  page,
}) => {
  const items = timeline(page).getByRole("listitem");
  await expect(items.first()).toContainText(t("activity.repair"));
  await expect(items.nth(1)).toContainText(t("events.kinds.app_unhealthy"));
  await expect(items.last()).toContainText(
    t("activity.repairLine", {
      action: "restart",
      dryRun: t("activity.dryRun"),
      result: "ok",
      reason: "NotReady",
    }),
  );
});

test("type filter keeps events or repairs", async ({ page }) => {
  const type = page.getByRole("tablist", { name: t("activity.filterType") });
  await type.getByRole("tab", { name: t("activity.typeRepairs") }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(2);
  await type.getByRole("tab", { name: t("activity.typeEvents") }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(3);
  await type.getByRole("tab", { name: t("activity.typeAll") }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(5);
});

test("severity filter keeps one level", async ({ page }) => {
  const severity = page.getByRole("tablist", {
    name: t("activity.filterSeverity"),
  });
  await severity.getByRole("tab", { name: t("tone.critical") }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(1);
  await expect(timeline(page)).toContainText("CrashLoopBackOff");
  await severity.getByRole("tab", { name: t("tone.warning") }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(1);
  await expect(timeline(page)).toContainText(
    t("events.kinds.saturation_start"),
  );
});

test("an event pushed by the API appears without reloading", async ({
  page,
  mock,
}) => {
  // Le flux est ouvert dès l'affichage de la page.
  await expect
    .poll(() => mock.openStreams(), { timeout: 10_000 })
    .toBeGreaterThan(0);
  // Un événement sans date valide est ignoré sans casser la page (#100).
  await mock.pushEvent({ id: "probe" });
  await mock.pushEvent({
    id: "e9",
    time: new Date().toISOString(),
    source: "watch",
    kind: "app_recovered",
    severity: "info",
    subject: "boutique/panier",
    message: t("events.kinds.app_recovered"),
  });
  await expect(timeline(page)).toContainText(t("events.kinds.app_recovered"));
});
