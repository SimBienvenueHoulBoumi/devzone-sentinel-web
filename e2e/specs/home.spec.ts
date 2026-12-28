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

test("platform status counts the applications in error", async ({ page }) => {
  const status = page.getByRole("region", { name: t("home.platformState") });
  await expect(status).toContainText(DEGRADED);
  await expect(page.getByRole("banner")).toContainText(DEGRADED);
  // Valeur visible et description pour les lecteurs d'écran sont deux éléments distincts.
  await expect(page.getByRole("main")).toContainText(
    new RegExp(`13/14\\s*${t("home.healthyApps")}`),
  );
});

test("service shortcuts open the tools in a new tab", async ({ page }) => {
  const services = page.getByRole("region", { name: t("nav.services") });
  const argo = services.getByRole("link", {
    name: `Argo CD ${t("common.newTab")}`,
  });
  await expect(argo).toHaveAttribute("href", "https://argocd.devzone.internal");
  await expect(argo).toHaveAttribute("target", "_blank");
  await expect(argo).toHaveAttribute("rel", /noopener/);
  await services.getByRole("link", { name: t("home.allServices") }).click();
  await expect(page).toHaveURL(/\/services$/);
});

test("latest alerts come from the live feed and link to the application", async ({
  page,
}) => {
  const alerts = page.getByRole("region", { name: t("home.latestAlerts") });
  await expect(alerts.getByText(t("events.live"))).toBeVisible();
  const feed = alerts.getByRole("log", { name: t("events.feed") });
  await expect(feed).toContainText("Deployment failing: CrashLoopBackOff");
  await feed.getByRole("link", { name: "checkout/cart" }).click();
  await expect(page).toHaveURL(/\/applications\/checkout\/cart$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "cart" }),
  ).toBeVisible();
});

test("errors table lists the failing application", async ({ page }) => {
  const errors = page.getByRole("table", { name: t("apps.failingTitle") });
  await expect(errors.getByRole("row")).toHaveCount(2);
  await expect(errors.getByRole("row").nth(1)).toContainText("checkout");
  await expect(errors.getByRole("row").nth(1)).toContainText(
    "CrashLoopBackOff",
  );
  await page.getByRole("link", { name: t("home.allApps") }).click();
  await expect(page).toHaveURL(/\/applications$/);
});

test("criticality by service keeps the open alert apart from the past incidents", async ({
  page,
}) => {
  const panel = page.getByRole("region", { name: t("criticality.title") });
  const totals = panel.getByRole("list", { name: t("criticality.totals") });
  await expect(totals.getByRole("listitem")).toHaveText([
    new RegExp(`${t("tone.critical")}\\s*1`),
    new RegExp(`${t("tone.warning")}\\s*0`),
  ]);
  const past = panel
    .getByRole("table", { name: t("criticality.past") })
    .getByRole("row");
  await expect(past).toHaveCount(2);
  await expect(past.nth(1)).toContainText("docker-desktop");
  const open = panel
    .getByRole("table", { name: t("criticality.title") })
    .getByRole("row");
  await expect(open).toHaveCount(2);
  await expect(open.nth(1)).toContainText(
    t("criticality.openCount", { count: 1 }),
  );
  await open.nth(1).getByRole("link", { name: "checkout/cart" }).click();
  await expect(page).toHaveURL(/\/applications\/checkout\/cart$/);
});
