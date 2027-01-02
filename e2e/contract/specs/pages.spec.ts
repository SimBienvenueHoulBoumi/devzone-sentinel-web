// Pages sur la sentinelle réelle : chaque page de la console s'ouvre, affiche son titre et ses données réelles, sans
// erreur dans le navigateur. Les données viennent du cluster kwok (e2e/contract/fixtures.yaml) et de l'agent de test.
import { expect, test as base, type Page } from "@playwright/test";
import { t } from "../../support/i18n.ts";

// Rôle complet, posé comme une session SSO (cookie lu par le relais d'entrée).
const test = base.extend<{ errors: string[] }>({
  context: async ({ context, baseURL }, use) => {
    await context.addCookies([
      {
        name: "e2e-groups",
        value: encodeURIComponent("portal,superadmin"),
        url: baseURL!,
      },
    ]);
    await use(context);
  },
  errors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(`uncaught: ${error.message}`));
    await use(errors);
  },
});

async function title(page: Page, name: string) {
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("the home page shows the real platform state", async ({
  page,
  errors,
}) => {
  await page.goto("/");
  await title(page, t("nav.home"));
  await expect(page.getByText("checkout/cart").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("the applications page lists the real workloads", async ({
  page,
  errors,
}) => {
  await page.goto("/applications");
  await title(page, t("nav.applications"));
  await expect(page.getByRole("cell", { name: "cart" }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "web" }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("the resources page opens", async ({ page, errors }) => {
  await page.goto("/ressources");
  await title(page, t("appDetail.tabResources"));
  expect(errors).toEqual([]);
});

test("the services page opens", async ({ page, errors }) => {
  await page.goto("/services");
  await title(page, t("nav.services"));
  expect(errors).toEqual([]);
});

test("the activity page shows the real events", async ({ page, errors }) => {
  await page.goto("/activite");
  await title(page, t("nav.activity"));
  await expect(page.getByText("checkout/cart").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("the configuration page lists the clusters and the pending update", async ({
  page,
  errors,
}) => {
  await page.goto("/configuration");
  await title(page, t("nav.configuration"));
  await expect(page.getByRole("main").getByText("lab-1").first()).toBeVisible();
  await expect(page.locator("#updates")).toContainText("v0.27.0");
  expect(errors).toEqual([]);
});

// Membres passe par le fournisseur d'identité, absent ici : la sentinelle répond 503 et la page le dit, sans planter.
test("the members page reports the missing identity provider", async ({
  page,
  errors,
}) => {
  await page.goto("/membres");
  await title(page, t("nav.members"));
  await expect(page.getByRole("alert").first()).toBeVisible();
  expect(errors.filter((e) => !/status of 503/.test(e))).toEqual([]);
});
