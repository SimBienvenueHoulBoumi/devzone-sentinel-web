// Configuration : clusters (liste, fiche, audit, connexion d'un nouveau cluster) et conservation de l'activité.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/configuration");
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.configuration") }),
  ).toBeVisible();
});

test.describe("clusters", () => {
  test("the table lists the connected cluster", async ({ page }) => {
    const clusters = page.getByRole("table", { name: t("clusters.caption") });
    const row = clusters.getByRole("rowgroup").nth(1).getByRole("row").first();
    await expect(row).toContainText("lab-1");
    await expect(row).toContainText(t("clusters.status.connected"));
    await expect(row).toContainText("v1.34.1");
    await expect(row).toContainText("1 / 1");
  });

  test("a cluster opens its card with nodes and the latest audit", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "lab-1" }).click();
    const card = page.getByRole("dialog", { name: "lab-1" });
    await expect(card.getByRole("code").first()).toHaveText("c1");
    await expect(
      card.getByRole("listitem").filter({ hasText: "docker-desktop" }),
    ).toContainText(t("clusters.ready"));
    const checks = card.getByRole("list", { name: t("audit.checksList") });
    await expect(
      checks
        .getByRole("listitem")
        .filter({ hasText: t("audit.checks.image-without-tag") }),
    ).toContainText(t("audit.ok"));
    const root = checks
      .getByRole("listitem")
      .filter({ hasText: t("audit.checks.container-root") })
      .first();
    await expect(root).toContainText(t("audit.alert"));
    await expect(root).toContainText(
      `Deployment checkout/cart${t("audit.container", { name: "app" })}`,
    );
  });

  test("launching an audit asks the agent", async ({ page, mock }) => {
    await page.getByRole("button", { name: "lab-1" }).click();
    await page
      .getByRole("dialog", { name: "lab-1" })
      .getByRole("button", { name: t("audit.launch") })
      .click();
    await expect
      .poll(async () =>
        (await mock.calls()).some(
          (call) =>
            call.method === "POST" && call.path === "/api/clusters/c1/audit",
        ),
      )
      .toBe(true);
  });

  test("the card closes with its button and with Escape", async ({ page }) => {
    await page.getByRole("button", { name: "lab-1" }).click();
    await page
      .getByRole("dialog", { name: "lab-1" })
      .getByRole("button", { name: t("common.close") })
      .click();
    await expect(page.getByRole("dialog", { name: "lab-1" })).toHaveCount(0);
    await page.getByRole("button", { name: "lab-1" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "lab-1" })).toHaveCount(0);
  });

  test("connecting another cluster gives its install command", async ({
    page,
    mock,
  }) => {
    await page.getByRole("button", { name: t("clusters.connect") }).click();
    const dialog = page.getByRole("dialog", { name: t("clusters.connect") });
    await dialog
      .getByRole("textbox", { name: t("setup.name") })
      .fill("prod-eu");
    await dialog
      .getByRole("combobox", { name: t("clusters.environment") })
      .selectOption("prod");
    await dialog
      .getByRole("textbox", { name: t("setup.repoUrl") })
      .fill("https://github.com/team/config.git");
    await dialog.getByRole("button", { name: t("setup.generate") }).click();
    await expect(dialog).toContainText(
      "devzonectl agent install --platform https://devzone.internal --token e2e-token",
    );
    const registration = (await mock.calls()).find(
      (call) => call.path === "/api/clusters/registrations",
    );
    expect(registration?.body).toEqual({
      name: "prod-eu",
      environment: "prod",
      configRepo: { url: "https://github.com/team/config.git" },
    });
  });

  test("the new cluster is not reported connected before its own agent (#95)", async ({
    page,
    mock,
  }) => {
    await page.getByRole("button", { name: t("clusters.connect") }).click();
    const dialog = page.getByRole("dialog", { name: t("clusters.connect") });
    await dialog
      .getByRole("textbox", { name: t("setup.name") })
      .fill("prod-eu");
    await dialog
      .getByRole("textbox", { name: t("setup.repoUrl") })
      .fill("https://github.com/team/config.git");
    await dialog.getByRole("button", { name: t("setup.generate") }).click();
    await expect(dialog).toContainText("e2e-token");
    // lab-1 est déjà connecté : l'attente continue tant que prod-eu ne l'est pas.
    await page.waitForTimeout(4_000);
    await expect(dialog).not.toContainText(t("setup.connected"));

    await mock.connectAgent("prod-eu");
    await expect(dialog).toContainText(
      t("setup.connectedNamed", {
        name: "prod-eu",
        note: t("configuration.tableUpdating"),
      }),
      { timeout: 10_000 },
    );
    await expect(
      page.getByRole("table", { name: t("clusters.caption") }),
    ).toContainText("prod-eu", { timeout: 15_000 });
  });
});

test.describe("activity retention", () => {
  const field = (page: import("@playwright/test").Page) =>
    page.getByRole("spinbutton", {
      name: t("settings.days"),
    });

  test("shows the current value and saves a new one", async ({
    page,
    mock,
  }) => {
    await expect(field(page)).toHaveValue("7");
    await field(page).fill("30");
    await page.getByRole("button", { name: t("settings.save") }).click();
    await expect
      .poll(
        async () =>
          (await mock.calls()).find(
            (call) => call.method === "PUT" && call.path === "/api/settings",
          )?.body,
      )
      .toEqual({ activity: { retentionDays: 30 } });
    await page.reload();
    await expect(field(page)).toHaveValue("30");
  });

  test("never delete saves zero", async ({ page, mock }) => {
    await page.getByRole("checkbox", { name: t("settings.never") }).check();
    await page.getByRole("button", { name: t("settings.save") }).click();
    await expect
      .poll(
        async () =>
          (await mock.calls()).find((call) => call.method === "PUT")?.body,
      )
      .toEqual({ activity: { retentionDays: 0 } });
  });
});
