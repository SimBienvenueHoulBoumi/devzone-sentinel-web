// Écran bloquant sans cluster connecté : enregistrement d'un cluster par le superadmin, attente de l'agent,
// ouverture de la console dès la connexion.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test.describe("without a connected cluster", () => {
  test.beforeEach(async ({ mock }) => {
    await mock.scenario({ clusterConnected: false });
  });

  test("every page shows the gate instead of the console", async ({ page }) => {
    for (const path of ["/", "/applications", "/configuration"]) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: t("setup.title"),
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: t("nav.main") }),
      ).toHaveCount(0);
    }
  });

  test("the registration form validates the cluster name", async ({
    page,
    mock,
  }) => {
    await page.goto("/");
    const form = page.getByRole("form", { name: t("clusters.connect") });
    await form.getByRole("textbox", { name: t("setup.name") }).fill("");
    await form.getByRole("button", { name: t("setup.generate") }).click();
    await expect(
      form.getByText(t("registration.errors.nameRequired")),
    ).toBeVisible();

    await form
      .getByRole("textbox", { name: t("setup.name") })
      .fill("Mon Cluster");
    await form.getByRole("button", { name: t("setup.generate") }).click();
    await expect(
      form.getByText(t("registration.errors.nameFormat")),
    ).toBeVisible();

    const posts = (await mock.calls()).filter((call) => call.method === "POST");
    expect(posts).toEqual([]);
  });

  test("a valid registration shows the install command, then the console opens once the agent connects", async ({
    page,
    mock,
  }) => {
    await page.goto("/");
    const form = page.getByRole("form", { name: t("clusters.connect") });
    await form.getByRole("textbox", { name: t("setup.name") }).fill("lab-2");
    await form
      .getByRole("combobox", { name: t("clusters.environment") })
      .selectOption("recette");
    await form.getByRole("button", { name: t("setup.generate") }).click();

    await expect(
      page.getByText(
        "devzonectl agent install --platform https://devzone.internal --token e2e-token",
      ),
    ).toBeVisible();
    const registration = (await mock.calls()).find(
      (call) => call.path === "/api/clusters/registrations",
    );
    expect(registration?.method).toBe("POST");
    expect(registration?.body).toEqual({
      name: "lab-2",
      environment: "recette",
    });

    // L'agent se connecte : la page le détecte et ouvre la console.
    await mock.connectAgent("lab-2");
    await expect(
      page.getByRole("navigation", { name: t("nav.main") }),
    ).toBeVisible({ timeout: 20_000 });
  });

  test.describe("portal role", () => {
    test.use({ role: "portail" });

    test("asks an administrator instead of offering the form", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(page.getByText(t("setup.configRequiredText"))).toBeVisible();
      await expect(
        page.getByRole("form", { name: t("clusters.connect") }),
      ).toHaveCount(0);
    });
  });
});
