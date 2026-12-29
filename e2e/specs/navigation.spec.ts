// Navigation : menu, fil d'Ariane, anciennes adresses redirigées.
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

test("the menu reaches every page and marks the current one", async ({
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
  // Au premier niveau, le menu suffit : pas de fil d'Ariane.
  await expect(crumbs).toHaveCount(0);
  await page.goBack();
  await crumbs.getByRole("link", { name: t("nav.home") }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.home") }),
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
