// Droits : ce que chaque rôle voit, et ce qui lui est refusé.
import { expect, openAccountMenu, test } from "../support/fixtures.ts";

const SUPERVISION_PAGES = [
  "/applications",
  "/ressources",
  "/activite",
  "/configuration",
];

test.describe("portal role", () => {
  test.use({ role: "portail" });

  test("navigation offers only the portal pages", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    await expect(nav.getByRole("link")).toHaveText(["Accueil", "Services"]);
  });

  test("home shows the services without supervision panels", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Accueil" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Services" })).toBeVisible();
    await expect(
      page.getByRole("region", { name: "État de la plateforme" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Dernières alertes" }),
    ).toHaveCount(0);
  });

  for (const path of SUPERVISION_PAGES) {
    test(`supervision page ${path} is denied`, async ({ page }) => {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: "Accès refusé" }),
      ).toBeVisible();
      await expect(
        page.getByText(
          "Vous n'avez pas les droits nécessaires pour consulter cette page.",
        ),
      ).toBeVisible();
    });
  }

  test("account menu lists the session rights", async ({ page }) => {
    await page.goto("/");
    await openAccountMenu(page);
    await expect(page.getByText("Services : accordé")).toBeVisible();
    await expect(page.getByText("Supervision : refusée")).toBeVisible();
  });
});

test.describe("superadmin role", () => {
  test.use({ role: "portail,superadmin" });

  test("navigation offers every page", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    await expect(nav.getByRole("link")).toHaveText([
      "Accueil",
      "Services",
      "Applications",
      "Ressources",
      "Activité",
      "Configuration",
    ]);
  });

  test("account menu grants both rights", async ({ page }) => {
    await page.goto("/");
    await openAccountMenu(page);
    await expect(page.getByText("Services : accordé")).toBeVisible();
    await expect(page.getByText("Supervision : accordée")).toBeVisible();
  });

  test("the API receives the groups set by the SSO", async ({ page, mock }) => {
    await page.goto("/applications");
    await expect(
      page.getByRole("table", { name: "Applications supervisées" }),
    ).toBeVisible();
    const apps = (await mock.calls()).filter(
      (call) => call.path === "/api/apps",
    );
    expect(apps.length).toBeGreaterThan(0);
    for (const call of apps)
      expect(call.groups).toEqual(["portail", "superadmin"]);
  });
});

test.describe("no role", () => {
  test.use({ role: "aucun" });

  test("the console stays closed with a message for the administrator", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Connecter votre cluster" }),
    ).toBeVisible();
    await expect(
      page.getByText("Un administrateur doit la configurer."),
    ).toBeVisible();
    await expect(
      page.getByRole("form", { name: "Connecter un cluster" }),
    ).toHaveCount(0);
  });
});
