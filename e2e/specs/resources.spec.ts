// Ressources : jauges des nœuds, valeurs actuelles, courbes par période et par portée, applications gourmandes.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

const metricCalls = async (mock: import("../support/fixtures.ts").MockApi) =>
  (await mock.calls()).filter((call) => call.path === "/api/metrics");

test.beforeEach(async ({ page }) => {
  await page.goto("/ressources");
  await expect(
    page.getByRole("heading", { level: 1, name: t("appDetail.tabResources") }),
  ).toBeVisible();
});

test("node gauges show the current CPU and memory", async ({ page }) => {
  for (const name of [t("resources.nodesCpu"), t("resources.nodesMemory")]) {
    const region = page.getByRole("region", { name });
    await expect(
      region.getByRole("meter", { name: "docker-desktop" }),
    ).toBeVisible();
    await expect(region).toContainText(/\d+\s*%/);
  }
});

test("current values table lists each node with its range", async ({
  page,
}) => {
  const values = page.getByRole("table", {
    name: t("resources.values.caption"),
  });
  const row = values.getByRole("rowgroup").nth(1).getByRole("row").first();
  await expect(row.getByRole("cell").first()).toHaveText("docker-desktop");
  await expect(row).toContainText(/\d+\s*%\s*–\s*\d+\s*%/);
});

test("charts follow the chosen period", async ({ page, mock }) => {
  await expect(
    page.getByRole("img", { name: "Processeur, 1 h" }),
  ).toBeVisible();
  await page
    .getByRole("tablist", { name: t("appDetail.period") })
    .getByRole("tab", { name: t("resources.periods.6h") })
    .click();
  await expect(
    page.getByRole("img", { name: "Processeur, 6 h" }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      (await metricCalls(mock)).some((call) => call.path === "/api/metrics"),
    )
    .toBe(true);
  const ranges = (await mock.calls())
    .filter((call) => call.path === "/api/metrics")
    .map((call) => call.method);
  expect(ranges.length).toBeGreaterThan(0);
});

test("charts follow the chosen scope", async ({ page }) => {
  const scope = page.getByRole("tablist", { name: t("resources.scope") });
  await scope
    .getByRole("tab", { name: t("resources.scopeNamespaces") })
    .click();
  await expect(
    scope.getByRole("tab", { name: t("resources.scopeNamespaces") }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("img", { name: /Processeur/ })).toContainText(
    "checkout",
  );
  await expect(page.getByRole("img", { name: /Processeur/ })).toContainText(
    "payment",
  );
});

test("top applications link to their page", async ({ page }) => {
  const top = page.getByRole("table", {
    name: t("topApps.caption"),
  });
  await top.getByRole("link", { name: "cart" }).click();
  await expect(page).toHaveURL(/\/applications\/checkout\/cart/);
});

test("declared memory panel compares used and declared memory per namespace", async ({
  page,
}) => {
  const panel = page.getByRole("region", { name: t("declaredMemory.title") });
  await expect(panel).toBeVisible();
  const list = panel.getByRole("list", { name: t("declaredMemory.caption") });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list).toContainText("checkout");
  await expect(list).toContainText("payment");
  // Les deux namespaces du faux serveur déclarent leur mémoire (metric=memory_request).
  await expect(list).not.toContainText(
    t("declaredMemory.rowUndeclared", { used: "" }).trim(),
  );
  // Le faux serveur fournit aussi la recommandation du VPA (metric=memory_recommended).
  await expect(list).toContainText(
    t("declaredMemory.rowRecommended", { recommended: "" }).trim(),
  );
});

test("a saturation event refreshes the measurements at once", async ({
  page,
  mock,
}) => {
  await expect(
    page.getByRole("region", { name: t("declaredMemory.title") }),
  ).toBeVisible();
  await expect
    .poll(() => mock.openStreams(), { timeout: 10_000 })
    .toBeGreaterThan(0);
  const before = (await metricCalls(mock)).length;
  await mock.pushEvent({
    id: "900",
    time: new Date().toISOString(),
    source: "probes",
    kind: "saturation_start",
    severity: "warning",
    subject: "node:docker-desktop",
    message: "disk almost full",
  });
  // Bien avant les 30 s du rafraîchissement périodique : les huit mesures de la page sont relues.
  await expect
    .poll(async () => (await metricCalls(mock)).length - before, {
      timeout: 5_000,
    })
    .toBeGreaterThanOrEqual(8);
});
