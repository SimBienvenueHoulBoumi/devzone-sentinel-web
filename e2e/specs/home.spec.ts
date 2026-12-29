// Accueil du superadmin : état global, raccourcis vers les services, santé, alertes et erreurs.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

// Libellé de l'état de la plateforme attendu pour les données simulées (1 application en défaut sur 14).
const DEGRADED = t("platform.counts", {
  label: t("platform.warning"),
  unhealthy: 1,
  total: 14,
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("four figures sum up the platform, each leading to its page", async ({
  page,
}) => {
  const figures = page.getByRole("region", { name: t("home.platformState") });
  await expect(figures).toContainText(t("home.state.warning"));
  await expect(page.getByRole("banner")).toContainText(DEGRADED);
  // Valeur visible et description pour les lecteurs d'écran sont deux éléments distincts.
  await expect(figures).toContainText(
    new RegExp(`13/14\\s*${t("home.healthyApps")}`),
  );
  await figures.getByRole("link", { name: t("nav.resources") }).click();
  await expect(page).toHaveURL(/\/ressources$/);
});

test("service shortcuts open the tools in a new tab", async ({ page }) => {
  const services = page.getByRole("region", { name: t("home.yourServices") });
  const argo = services.getByRole("link", {
    name: `Argo CD ${t("common.newTab")}`,
  });
  await expect(argo).toHaveAttribute("href", "https://argocd.devzone.internal");
  await expect(argo).toHaveAttribute("target", "_blank");
  await expect(argo).toHaveAttribute("rel", /noopener/);
  await services
    .getByRole("link", { name: t("home.allServices", { count: 3 }) })
    .click();
  await expect(page).toHaveURL(/\/services$/);
});

test("a service opened from the services page comes first at home", async ({
  page,
  context,
}) => {
  await context.route("https://harbor.devzone.internal/**", (route) =>
    route.fulfill({ body: "ok" }),
  );
  await page.goto("/services");
  const harbor = page.getByRole("link", {
    name: `Harbor ${t("common.newTab")}`,
  });
  await expect(async () => {
    const opened = context.waitForEvent("page", { timeout: 1_000 });
    await harbor.click();
    await (await opened).close();
    expect(
      await page.evaluate(() =>
        window.localStorage.getItem("devzone.services.recent"),
      ),
    ).toContain("Harbor");
  }).toPass();
  await page.goto("/");
  await expect(
    page
      .getByRole("region", { name: t("home.yourServices") })
      .getByRole("article")
      .first(),
  ).toContainText("Harbor");
});

test("a failing application is one line that leads to its page", async ({
  page,
}) => {
  const problems = page.getByRole("region", { name: t("home.toHandle") });
  await expect(problems.getByRole("listitem")).toHaveCount(1);
  await expect(problems).toContainText("CrashLoopBackOff");
  await problems.getByRole("link", { name: "checkout/cart" }).click();
  await expect(page).toHaveURL(/\/applications\/checkout\/cart$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "cart" }),
  ).toBeVisible();
});

// Pourquoi mesurer : un bloc décalé de quelques pixels ne fait échouer aucun autre test et se voit au premier regard.
test("every block shares the same edges and columns", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 850 });
  const regions = [t("home.platformState"), t("home.yourServices")].map(
    (name) => page.getByRole("region", { name }),
  );
  const nav = page.getByRole("navigation", { name: t("nav.main") });
  const title = page.getByRole("heading", { level: 1 });
  await expect(regions[1]!.getByRole("article").first()).toBeVisible();
  const box = async (target: import("@playwright/test").Locator) => {
    const found = await target.boundingBox();
    return found ?? { x: NaN, y: NaN, width: NaN, height: NaN };
  };
  const left = (await box(title)).x;
  for (const block of [
    nav,
    ...regions,
    page.getByRole("region", { name: t("home.toHandle") }),
  ]) {
    expect((await box(block)).x).toBe(left);
  }
  const figures = await regions[0]!.locator(":scope > div").all();
  const cards = await regions[1]!.getByRole("listitem").all();
  expect(figures).toHaveLength(4);
  for (const [index, card] of cards.entries()) {
    const figure = await box(figures[index]!);
    expect((await box(card)).x).toBeCloseTo(figure.x, 0);
    expect((await box(card)).width).toBeCloseTo(figure.width, 0);
  }
  const heights = await Promise.all(
    figures.map(async (figure) => (await box(figure)).height),
  );
  expect(new Set(heights).size).toBe(1);
});

test("criticality by service shows the open alerts only", async ({ page }) => {
  await page.goto("/sante");
  const panel = page.getByRole("region", { name: t("criticality.title") });
  const totals = panel.getByRole("list", { name: t("criticality.totals") });
  await expect(totals.getByRole("listitem")).toHaveText([
    new RegExp(`${t("tone.critical")}\\s*1`),
    new RegExp(`${t("tone.warning")}\\s*0`),
  ]);
  const open = panel
    .getByRole("table", { name: t("criticality.title") })
    .getByRole("row");
  await expect(open).toHaveCount(2);
  await expect(panel).not.toContainText("docker-desktop");
  await expect(open.nth(1)).toContainText(
    t("criticality.openCount", { count: 1 }),
  );
  await open.nth(1).getByRole("link", { name: "checkout/cart" }).click();
  await expect(page).toHaveURL(/\/applications\/checkout\/cart$/);
});
