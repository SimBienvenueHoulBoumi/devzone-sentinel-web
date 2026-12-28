// Langue de la console : français par défaut, bascule FR/EN gardée au rechargement, partout (pages, alertes, fenêtres).
import type { Page } from "@playwright/test";
import { expect, test } from "../support/fixtures.ts";
import { en, fr } from "../support/i18n.ts";
import { textsOnlyIn } from "../support/language.ts";

const switchTo = async (page: Page, name: string) => {
  // La bascule recharge la page : on attend la nouvelle langue sur la racine du document.
  await expect(async () => {
    await page
      .getByRole("group", { name: /Langue|Language/ })
      .getByRole("button", { name })
      .click({ timeout: 2_000 });
    await expect(page.locator("html")).toHaveAttribute(
      "lang",
      name === "English" ? "en" : "fr",
      { timeout: 3_000 },
    );
  }).toPass();
};

// Vrai mélange de langues : un texte propre à l'autre langue visible sur la page.
const foreignTexts = async (page: Page, other: "fr" | "en") => {
  const body = await page.locator("body").innerText();
  return textsOnlyIn(other).filter((text) => body.includes(text));
};

test("French by default, in the document language too", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(
    page.getByRole("heading", { level: 1, name: fr.t("nav.home") }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", { name: fr.t("topbar.language") })
      .getByRole("button", { name: fr.t("languages.fr") }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("switching to English is kept after a reload, then back to French", async ({
  page,
  context,
}) => {
  await page.goto("/applications");
  await switchTo(page, en.t("languages.en"));
  await expect(page).toHaveURL(/\/applications$/);
  await expect(
    page.getByRole("heading", { level: 1, name: en.t("nav.applications") }),
  ).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === "devzone-locale")?.value).toBe("en");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page
    .getByRole("navigation", { name: en.t("nav.main") })
    .getByRole("link", { name: en.t("nav.resources") })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: en.t("nav.resources") }),
  ).toBeVisible();

  await switchTo(page, fr.t("languages.fr"));
  await expect(
    page.getByRole("heading", { level: 1, name: fr.t("nav.resources") }),
  ).toBeVisible();
});

test.describe("in English", () => {
  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      { name: "devzone-locale", value: "en", url: "http://127.0.0.1:3300" },
    ]);
  });

  test("alerts are in English", async ({ page }) => {
    await page.goto("/applications");
    await expect(page.getByRole("main")).toContainText(
      en.tp("apps.failingMessage", 1),
    );
  });

  test("dialogs and their forms are in English", async ({ page }) => {
    await page.goto("/configuration");
    await page.getByRole("button", { name: en.t("clusters.connect") }).click();
    const dialog = page.getByRole("dialog", { name: en.t("clusters.connect") });
    await dialog
      .getByRole("textbox", { name: en.t("setup.name") })
      .fill("Bad Name");
    await dialog.getByRole("button", { name: en.t("setup.generate") }).click();
    await expect(dialog).toContainText(en.t("registration.errors.nameFormat"));
    await dialog.getByRole("button", { name: en.t("common.close") }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: "lab-1" }).click();
    const card = page.getByRole("dialog", { name: "lab-1" });
    await expect(
      card.getByRole("heading", { name: en.t("audit.title") }),
    ).toBeVisible();
    await expect(card).toContainText(en.t("audit.checks.container-root"));
  });

  test("dates and numbers follow the language", async ({ page }) => {
    await page.goto("/applications");
    await expect(page.getByRole("table").first()).toContainText(/ago/);
  });

  for (const path of [
    "/",
    "/services",
    "/sante",
    "/applications",
    "/ressources",
    "/activite",
    "/configuration",
  ]) {
    test(`no French text on ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect.poll(() => foreignTexts(page, "fr")).toEqual([]);
    });
  }

  test("an address with a language saves it and drops it from the address", async ({
    page,
    context,
  }) => {
    await context.clearCookies();
    await page.goto("/fr/services");
    await expect(page).toHaveURL(/\/services$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});

for (const path of [
  "/",
  "/services",
  "/sante",
  "/applications",
  "/ressources",
  "/activite",
  "/configuration",
]) {
  test(`no English text on ${path} in French`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect.poll(() => foreignTexts(page, "en")).toEqual([]);
  });
}
