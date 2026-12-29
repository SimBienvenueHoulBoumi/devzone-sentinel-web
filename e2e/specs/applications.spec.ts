// Applications supervisées : liste, alerte, filtres, tri, pagination, puis fiche d'une application et ses onglets.
import { expect, test } from "../support/fixtures.ts";
import { t, tp } from "../support/i18n.ts";

const table = (page: import("@playwright/test").Page) =>
  page.getByRole("table", { name: t("apps.caption") });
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
      page.getByRole("alert").filter({ hasText: t("apps.failingTitle") }),
    ).toContainText(tp("apps.failingMessage", 1));
    await expect(rows(page).first()).toContainText("cart");
    await expect(rows(page).first()).toContainText(t("apps.facts.failing"));
    // Réparations de la dernière heure
    await expect(rows(page).first().getByRole("cell").last()).toHaveText("2");
  });

  test("ten rows per page, with a working pagination", async ({ page }) => {
    const pagination = page.getByRole("navigation", {
      name: t("table.pagination"),
    });
    await expect(rows(page)).toHaveCount(10);
    await expect(pagination).toContainText(
      t("table.range", { start: 1, end: 10, total: 14 }),
    );
    await expect(
      pagination.getByRole("button", { name: t("table.previous") }),
    ).toBeDisabled();
    await pagination.getByRole("button", { name: t("table.next") }).click();
    await expect(rows(page)).toHaveCount(4);
    await expect(pagination).toContainText(
      t("table.range", { start: 11, end: 14, total: 14 }),
    );
    await expect(
      pagination.getByRole("button", { name: t("table.next") }),
    ).toBeDisabled();
    await pagination.getByRole("button", { name: "Page 1" }).click();
    await expect(rows(page)).toHaveCount(10);
  });

  test("only failing applications on demand", async ({ page }) => {
    await page.getByRole("button", { name: t("apps.onlyErrors") }).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText("cart");
  });

  test("the text filter narrows the table", async ({ page }) => {
    await page
      .getByRole("searchbox", { name: t("table.filterLabel") })
      .fill("payment");
    await expect(rows(page)).toHaveCount(6);
    for (const row of await rows(page).all())
      await expect(row).toContainText("payment");
    await page
      .getByRole("searchbox", { name: t("table.filterLabel") })
      .fill("introuvable");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText(t("table.noMatch"));
  });

  test("columns sort on click", async ({ page }) => {
    const sort = table(page).getByRole("button", {
      name: t("appDetail.application"),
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
    await page.getByRole("button", { name: t("supervision.refresh") }).click();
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
    await rows(page).first().getByRole("button", { name: "cart" }).click();
    const panel = page.getByRole("dialog", { name: "checkout/cart" });
    await expect(panel).toContainText(t("apps.facts.failing"));
    await panel.getByRole("button", { name: t("common.close") }).click();
    await expect(panel).toHaveCount(0);
    await rows(page).first().getByRole("button", { name: "cart" }).click();
    await page
      .getByRole("dialog", { name: "checkout/cart" })
      .getByRole("link", { name: t("apps.drawer.open") })
      .click();
    await expect(page).toHaveURL(/\/applications\/checkout\/cart$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "cart" }),
    ).toBeVisible();
  });
});

test.describe("detail", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/applications/checkout/cart");
    await expect(
      page.getByRole("heading", { level: 1, name: "cart" }),
    ).toBeVisible();
  });

  test("overview shows the state of the application", async ({ page }) => {
    const state = page.getByRole("region", { name: t("appDetail.state") });
    await expect(state.getByRole("definition").first()).toHaveText(
      t("apps.facts.failing"),
    );
    await expect(state).toContainText("CrashLoopBackOff");
    await expect(state).toContainText("Deployment");
  });

  test("resources tab charts the application", async ({ page, mock }) => {
    await page.getByRole("tab", { name: t("appDetail.tabResources") }).click();
    await expect(
      page.getByRole("tab", { name: t("appDetail.tabResources") }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("img", { name: /Processeur/ })).toBeVisible();
    const metrics = (await mock.calls()).filter(
      (call) => call.path === "/api/metrics",
    );
    expect(metrics.length).toBeGreaterThan(0);
  });

  test("events tab lists the events of this application only", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: t("activity.typeEvents") }).click();
    const panel = page.getByRole("region", {
      name: t("appDetail.events"),
    });
    await expect(panel).toContainText("Deployment failing: CrashLoopBackOff");
    await expect(panel).not.toContainText("cpu > 90%");
  });

  test("repairs tab lists the repairs of this application only", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: t("activity.typeRepairs") }).click();
    const repairs = page.getByRole("table", {
      name: t("history.caption"),
    });
    await expect(
      repairs.getByRole("rowgroup").nth(1).getByRole("row"),
    ).toHaveCount(1);
    await expect(repairs).toContainText("checkout/cart");
    await expect(repairs).not.toContainText("NotReady");
  });

  test("an unknown application answers the not found page", async ({
    page,
  }) => {
    // Rendu en flux : le code HTTP part avant que la page découvre l'absence, seul l'affichage fait foi.
    await page.goto("/applications/checkout/unknown");
    await expect(
      page.getByRole("heading", { level: 1, name: t("notFound.title") }),
    ).toBeVisible();
  });
});

test.describe("available services", () => {
  const METRICS = t("offers.service.monitoring");
  const offers = (page: import("@playwright/test").Page) =>
    page.getByRole("region", { name: t("offers.title") });

  test("a service is installed in one click, then leaves the list", async ({
    page,
    mock,
  }) => {
    // Le domaine se lit dans l'adresse d'un module en place ; 3 Gio allouables : les métriques tiennent, GitLab non.
    const portal = {
      name: "portal",
      sync: "Synced",
      health: "Healthy",
      url: "https://portal.lab.example.org",
    };
    await mock.setBase({ allowed: true, phase: "done", modules: [portal] });
    await page.goto("/applications");
    const install = (service: string) =>
      offers(page).getByRole("button", {
        name: t("offers.installLabel", { service }),
      });
    await expect(install("GitLab")).toBeDisabled();
    await expect(
      offers(page).getByRole("listitem").filter({ hasText: "GitLab" }),
    ).toContainText(t("offers.doesNotFit"));

    await expect(install("Harbor")).toHaveCount(0);

    await install(METRICS).click();
    const dialog = page.getByRole("dialog", {
      name: t("offers.confirmTitle", { service: METRICS }),
    });
    expect(
      (await mock.calls()).some(
        (call) => call.method === "POST" && call.path.endsWith("/bootstrap"),
      ),
    ).toBe(false);
    await dialog.getByRole("button", { name: t("offers.install") }).click();
    await expect
      .poll(
        async () =>
          (await mock.calls()).find(
            (call) =>
              call.method === "POST" &&
              call.path === "/api/clusters/c1/bootstrap",
          )?.body,
      )
      .toEqual({
        modules: ["traefik", "monitoring"],
        domain: "lab.example.org",
      });
    await expect(offers(page).getByText(t("offers.running"))).toBeVisible();

    await mock.setBase({
      phase: "done",
      modules: [
        portal,
        { name: "monitoring", sync: "Synced", health: "Healthy" },
      ],
    });
    await expect(offers(page).getByText(t("offers.running"))).toHaveCount(0);
    await expect(install(METRICS)).toHaveCount(0);
  });

  test("without consent, the block leads to the configuration", async ({
    page,
  }) => {
    await page.goto("/applications");
    await expect(offers(page)).toContainText(t("offers.consent"));
    await offers(page)
      .getByRole("link", { name: t("offers.configure") })
      .click();
    await expect(page).toHaveURL(/\/configuration$/);
  });
});
