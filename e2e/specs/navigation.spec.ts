// Navigation : menu latéral, fil d'Ariane, repli du menu, anciennes adresses redirigées.
import { expect, test } from "../support/fixtures.ts";

const PAGES = [
  { link: "Services", path: "/services", heading: "Services" },
  { link: "Applications", path: "/applications", heading: "Applications" },
  { link: "Ressources", path: "/ressources", heading: "Ressources" },
  { link: "Activité", path: "/activite", heading: "Activité" },
  { link: "Configuration", path: "/configuration", heading: "Configuration" },
  { link: "Accueil", path: "/", heading: "Accueil" },
];

test("the side menu reaches every page and marks the current one", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  for (const { link, path, heading } of PAGES) {
    await nav.getByRole("link", { name: link }).click();
    await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/" : path}$`));
    await expect(
      page.getByRole("heading", { level: 1, name: heading }),
    ).toBeVisible();
    await expect(nav.getByRole("link", { name: link })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test("breadcrumbs lead back to the parent pages", async ({ page }) => {
  await page.goto("/applications/boutique/panier");
  const crumbs = page.getByRole("navigation", { name: "Fil d'Ariane" });
  await expect(crumbs.getByRole("listitem")).toHaveText([
    "Accueil",
    "Applications",
    "panier",
  ]);
  await crumbs.getByRole("link", { name: "Applications" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Applications" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Fil d'Ariane" })
    .getByRole("link", { name: "Accueil" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Accueil" }),
  ).toBeVisible();
});

test("the side menu folds and stays folded after a reload", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  const unfold = nav.getByRole("button", { name: "Déployer la navigation" });
  // Le bouton rendu par le serveur ne réagit qu'une fois l'interface hydratée : on réessaie jusque-là.
  await expect(async () => {
    await nav
      .getByRole("button", { name: "Replier la navigation" })
      .click({ timeout: 1_000 });
    await expect(unfold).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(unfold).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(
    page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("button", { name: "Déployer la navigation" }),
  ).toBeVisible();
});

const REDIRECTS = [
  ["/supervision", "/"],
  ["/supervision/applications", "/applications"],
  [
    "/supervision/applications/boutique/panier",
    "/applications/boutique/panier",
  ],
  ["/supervision/ressources", "/ressources"],
  ["/supervision/evenements", "/activite"],
  ["/supervision/historique", "/activite"],
] as const;

for (const [from, to] of REDIRECTS) {
  test(`old address ${from} redirects to ${to}`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(new RegExp(`${to === "/" ? "3300/" : to}$`));
  });
}

test("skip link jumps to the content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Aller au contenu" });
  await expect(skip).toBeFocused();
  await skip.press("Enter");
  await expect(page).toHaveURL(/#contenu$/);
});
