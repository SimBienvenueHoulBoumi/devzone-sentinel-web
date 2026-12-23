// Activité : chronologie des événements et des réparations, filtres, et arrivée d'un événement en direct.
import { expect, test } from "../support/fixtures.ts";

const timeline = (page: import("@playwright/test").Page) =>
  page.getByRole("log", { name: "Chronologie de l'activité" });

test.beforeEach(async ({ page }) => {
  await page.goto("/activite");
  await expect(timeline(page).getByRole("listitem")).toHaveCount(5);
});

test("events and repairs share one timeline, newest first", async ({
  page,
}) => {
  const items = timeline(page).getByRole("listitem");
  await expect(items.first()).toContainText("Réparation");
  await expect(items.nth(1)).toContainText("Application en erreur");
  await expect(items.last()).toContainText("restart (essai) : ok — NotReady");
});

test("type filter keeps events or repairs", async ({ page }) => {
  const type = page.getByRole("tablist", { name: "Filtrer par type" });
  await type.getByRole("tab", { name: "Réparations" }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(2);
  await type.getByRole("tab", { name: "Événements" }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(3);
  await type.getByRole("tab", { name: "Tout" }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(5);
});

test("severity filter keeps one level", async ({ page }) => {
  const severity = page.getByRole("tablist", { name: "Filtrer par gravité" });
  await severity.getByRole("tab", { name: "Critique" }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(1);
  await expect(timeline(page)).toContainText("CrashLoopBackOff");
  await severity.getByRole("tab", { name: "Attention" }).click();
  await expect(timeline(page).getByRole("listitem")).toHaveCount(1);
  await expect(timeline(page)).toContainText("Saturation");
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
    message: "Application rétablie",
  });
  await expect(timeline(page)).toContainText("Application rétablie");
});
