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
      action: "Restart",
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
    subject: "checkout/cart",
    message: t("events.kinds.app_recovered"),
  });
  await expect(timeline(page)).toContainText(t("events.kinds.app_recovered"));
});

test("a finished alert is marked resolved and leaves the critical filter", async ({
  page,
  mock,
}) => {
  await expect
    .poll(() => mock.openStreams(), { timeout: 10_000 })
    .toBeGreaterThan(0);
  await expect(timeline(page).getByText(t("activity.resolved"))).toHaveCount(0);
  await mock.pushEvent({
    id: "e20",
    time: new Date().toISOString(),
    source: "sentinel",
    kind: "app_recovered",
    severity: "info",
    subject: "checkout/cart",
    message: "back",
  });
  await expect(timeline(page).getByText(t("activity.resolved"))).toHaveCount(1);
  await page
    .getByRole("tablist", { name: t("activity.filterSeverity") })
    .getByRole("tab", { name: t("tone.critical") })
    .click();
  await expect(page.getByText(t("activity.noneFiltered"))).toBeVisible();
});

test("a long history has pages", async ({ page, mock }) => {
  await expect
    .poll(() => mock.openStreams(), { timeout: 10_000 })
    .toBeGreaterThan(0);
  for (let n = 0; n < 20; n++) {
    await mock.pushEvent({
      id: `p${n}`,
      time: new Date().toISOString(),
      source: "console",
      kind: "info",
      severity: "info",
      subject: "lab-1",
      message: `event ${n}`,
    });
  }
  await expect(timeline(page).getByRole("listitem")).toHaveCount(20);
  await page.getByRole("button", { name: t("table.next") }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(5);
});

test("events of the console and of the cluster registry are listed", async ({
  page,
  mock,
}) => {
  await expect
    .poll(() => mock.openStreams(), { timeout: 10_000 })
    .toBeGreaterThan(0);
  for (const [id, kind] of [
    ["e10", "cluster"],
    ["e11", "deployment"],
    ["e12", "settings"],
    ["e13", "upcoming_kind"],
    ["e14", "oom_kill"],
    ["e15", "eviction"],
    ["e16", "node_pressure_start"],
  ]) {
    await mock.pushEvent({
      id,
      time: new Date().toISOString(),
      source: "console",
      kind,
      severity: "info",
      subject: "lab-1",
      message: t("events.kinds.info"),
    });
  }
  const list = timeline(page);
  await expect(list).toContainText(t("events.kinds.cluster"));
  await expect(list).toContainText(t("events.kinds.deployment"));
  await expect(list).toContainText(t("events.kinds.settings"));
  await expect(list).toContainText(t("events.kinds.unknown"));
  await expect(list).toContainText(t("events.kinds.oom_kill"));
  await expect(list).toContainText(t("events.kinds.eviction"));
  await expect(list).toContainText(t("events.kinds.node_pressure_start"));
});
