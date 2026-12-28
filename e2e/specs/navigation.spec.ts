// Navigation : menu latéral, fil d'Ariane, repli du menu, anciennes adresses redirigées.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

const PAGES = [
  { link: t("nav.services"), path: "/services", heading: t("nav.services") },
  { link: t("nav.health"), path: "/sante", heading: t("nav.health") },
  {
    link: t("nav.applications"),
    path: "/applications",
    heading: t("nav.applications"),
  },
  {
    link: t("appDetail.tabResources"),
    path: "/ressources",
    heading: t("appDetail.tabResources"),
  },
  { link: t("nav.activity"), path: "/activite", heading: t("nav.activity") },
  { link: t("nav.members"), path: "/membres", heading: t("nav.members") },
  {
    link: t("nav.configuration"),
    path: "/configuration",
    heading: t("nav.configuration"),
  },
  { link: t("nav.home"), path: "/", heading: t("nav.home") },
];

test("the side menu reaches every page and marks the current one", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: t("nav.main") });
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
  await page.goto("/applications/checkout/cart");
  const crumbs = page.getByRole("navigation", {
    name: t("common.breadcrumbs"),
  });
  await expect(crumbs.getByRole("listitem")).toHaveText([
    t("nav.home"),
    t("nav.applications"),
    "cart",
  ]);
  await crumbs.getByRole("link", { name: t("nav.applications") }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.applications") }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: t("common.breadcrumbs") })
    .getByRole("link", { name: t("nav.home") })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.home") }),
  ).toBeVisible();
});

test("the side menu folds and stays folded after a reload", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: t("nav.main") });
  const unfold = nav.getByRole("button", { name: t("nav.expand") });
  // Le bouton rendu par le serveur ne réagit qu'une fois l'interface hydratée : on réessaie jusque-là.
  await expect(async () => {
    await nav
      .getByRole("button", { name: t("nav.collapse") })
      .click({ timeout: 1_000 });
    await expect(unfold).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(unfold).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(
    page
      .getByRole("navigation", { name: t("nav.main") })
      .getByRole("button", { name: t("nav.expand") }),
  ).toBeVisible();
});

const REDIRECTS = [
  ["/supervision", "/"],
  ["/supervision/applications", "/applications"],
  ["/supervision/applications/checkout/cart", "/applications/checkout/cart"],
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
  const skip = page.getByRole("link", { name: t("nav.skip") });
  await expect(skip).toBeFocused();
  await skip.press("Enter");
  await expect(page).toHaveURL(/#contenu$/);
});
