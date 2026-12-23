// Applications supervisées : liste, alerte, filtres, tri, pagination, puis fiche d'une application et ses onglets.
import { expect, test } from "../support/fixtures.ts";

const table = (page: import("@playwright/test").Page) =>
  page.getByRole("table", { name: "Applications supervisées" });
// Lignes de données, sans la ligne d'en-tête.
const rows = (page: import("@playwright/test").Page) =>
  table(page).getByRole("rowgroup").nth(1).getByRole("row");

test.describe("list", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/applications");
    await expect(table(page)).toBeVisible();
  });

  test("failing applications come first, with an alert", async ({ page }) => {
    await expect(
      page.getByRole("alert").filter({ hasText: "Erreurs" }),
    ).toContainText("1 application ne répond pas correctement.");
    await expect(rows(page).first()).toContainText("panier");
    await expect(rows(page).first()).toContainText("En erreur");
    // Réparations de la dernière heure
    await expect(rows(page).first().getByRole("cell").last()).toHaveText("2");
  });

  test("ten rows per page, with a working pagination", async ({ page }) => {
    const pagination = page.getByRole("navigation", {
      name: "Pagination du tableau",
    });
    await expect(rows(page)).toHaveCount(10);
    await expect(pagination).toContainText(/1–10 sur 14/);
    await expect(
      pagination.getByRole("button", { name: "Précédent" }),
    ).toBeDisabled();
    await pagination.getByRole("button", { name: "Suivant" }).click();
    await expect(rows(page)).toHaveCount(4);
    await expect(pagination).toContainText(/11–14 sur 14/);
    await expect(
      pagination.getByRole("button", { name: "Suivant" }),
    ).toBeDisabled();
    await pagination.getByRole("button", { name: "Page 1" }).click();
    await expect(rows(page)).toHaveCount(10);
  });

  test("only failing applications on demand", async ({ page }) => {
    await page.getByRole("button", { name: "En erreur seulement" }).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText("panier");
  });

  test("the text filter narrows the table", async ({ page }) => {
    await page
      .getByRole("searchbox", { name: "Filtrer le tableau" })
      .fill("paiement");
    await expect(rows(page)).toHaveCount(6);
    for (const row of await rows(page).all())
      await expect(row).toContainText("paiement");
    await page
      .getByRole("searchbox", { name: "Filtrer le tableau" })
      .fill("introuvable");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText(
      "Aucune ligne ne correspond au filtre.",
    );
  });

  test("columns sort on click", async ({ page }) => {
    const sort = table(page).getByRole("button", {
      name: "Application",
      exact: true,
    });
    await sort.click();
    await expect(rows(page).first()).toContainText(
      "argocd-application-controller",
    );
    await sort.click();
    await expect(rows(page).first()).toContainText("service-12");
  });

  test("refresh reloads the applications", async ({ page, mock }) => {
    const before = (await mock.calls()).filter(
      (call) => call.path === "/api/apps",
    ).length;
    await page.getByRole("button", { name: "Actualiser" }).click();
    await expect
      .poll(
        async () =>
          (await mock.calls()).filter((call) => call.path === "/api/apps")
            .length,
      )
      .toBeGreaterThan(before);
  });

  test("an application name opens a summary panel, then its page", async ({
    page,
  }) => {
    await rows(page).first().getByRole("button", { name: "panier" }).click();
    const panel = page.getByRole("dialog", { name: "boutique/panier" });
    await expect(panel).toContainText("En erreur");
    await panel.getByRole("button", { name: "Fermer" }).click();
    await expect(panel).toHaveCount(0);
    await rows(page).first().getByRole("button", { name: "panier" }).click();
    await page
      .getByRole("dialog", { name: "boutique/panier" })
      .getByRole("link", { name: "Ouvrir la page" })
      .click();
    await expect(page).toHaveURL(/\/applications\/boutique\/panier$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "panier" }),
    ).toBeVisible();
  });
});

test.describe("detail", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/applications/boutique/panier");
    await expect(
      page.getByRole("heading", { level: 1, name: "panier" }),
    ).toBeVisible();
  });

  test("overview shows the state of the application", async ({ page }) => {
    const state = page.getByRole("region", { name: "État de l'application" });
    await expect(state.getByRole("definition").first()).toHaveText("En erreur");
    await expect(state).toContainText("CrashLoopBackOff");
    await expect(state).toContainText("Deployment");
  });

  test("resources tab charts the application", async ({ page, mock }) => {
    await page.getByRole("tab", { name: "Ressources" }).click();
    await expect(page.getByRole("tab", { name: "Ressources" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("img", { name: /Processeur/ })).toBeVisible();
    const metrics = (await mock.calls()).filter(
      (call) => call.path === "/api/metrics",
    );
    expect(metrics.length).toBeGreaterThan(0);
  });

  test("events tab lists the events of this application only", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: "Événements" }).click();
    const panel = page.getByRole("region", {
      name: "Événements de l'application",
    });
    await expect(panel).toContainText(
      "Application en erreur : CrashLoopBackOff",
    );
    await expect(panel).not.toContainText("CPU du nœud");
  });

  test("repairs tab lists the repairs of this application only", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: "Réparations" }).click();
    const repairs = page.getByRole("table", {
      name: "Historique des réparations",
    });
    await expect(
      repairs.getByRole("rowgroup").nth(1).getByRole("row"),
    ).toHaveCount(1);
    await expect(repairs).toContainText("boutique/panier");
    await expect(repairs).not.toContainText("NotReady");
  });

  test("an unknown application answers the not found page", async ({
    page,
  }) => {
    // Rendu en flux : le code HTTP part avant que la page découvre l'absence, seul l'affichage fait foi.
    await page.goto("/applications/boutique/inconnue");
    await expect(page.getByText("This page could not be found.")).toBeVisible();
  });
});
