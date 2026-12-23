// Accueil du superadmin : état global, raccourcis vers les services, santé, alertes et erreurs.
import { expect, test } from "../support/fixtures.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("platform status counts the applications in error", async ({ page }) => {
  const status = page.getByRole("region", { name: "État de la plateforme" });
  await expect(status).toContainText("Plateforme dégradée (1/14 en défaut)");
  await expect(page.getByRole("banner")).toContainText(
    "Plateforme dégradée (1/14 en défaut)",
  );
  // Valeur visible et description pour les lecteurs d'écran sont deux éléments distincts.
  await expect(page.getByRole("main")).toContainText(
    /13\/14\s*applications en bon état/,
  );
});

test("service shortcuts open the tools in a new tab", async ({ page }) => {
  const services = page.getByRole("region", { name: "Services" });
  const argo = services.getByRole("link", {
    name: "Argo CD (s'ouvre dans un nouvel onglet)",
  });
  await expect(argo).toHaveAttribute("href", "https://argocd.devzone.internal");
  await expect(argo).toHaveAttribute("target", "_blank");
  await expect(argo).toHaveAttribute("rel", /noopener/);
  await services.getByRole("link", { name: "Tous les services" }).click();
  await expect(page).toHaveURL(/\/services$/);
});

test("latest alerts come from the live feed and link to the application", async ({
  page,
}) => {
  const alerts = page.getByRole("region", { name: "Dernières alertes" });
  await expect(
    alerts.getByText(/Connexion\s*:\s*Flux en direct/),
  ).toBeVisible();
  const feed = alerts.getByRole("log", { name: "Fil des événements" });
  await expect(feed).toContainText("Application en erreur : CrashLoopBackOff");
  await feed.getByRole("link", { name: "boutique/panier" }).click();
  await expect(page).toHaveURL(/\/applications\/boutique\/panier$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "panier" }),
  ).toBeVisible();
});

test("errors table lists the failing application", async ({ page }) => {
  const errors = page.getByRole("table", { name: "Erreurs" });
  await expect(errors.getByRole("row")).toHaveCount(2);
  await expect(errors.getByRole("row").nth(1)).toContainText("boutique");
  await expect(errors.getByRole("row").nth(1)).toContainText(
    "CrashLoopBackOff",
  );
  await page
    .getByRole("link", { name: "Voir toutes les applications" })
    .click();
  await expect(page).toHaveURL(/\/applications$/);
});
