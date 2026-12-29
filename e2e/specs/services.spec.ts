// Portail des services : liens groupés, ouverture dans un nouvel onglet, recherche de la barre du haut.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test.use({ role: "portal" });

test("services are grouped by category", async ({ page }) => {
  await page.goto("/services");
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.services") }),
  ).toBeVisible();
  const platform = page.getByRole("region", { name: "Plateforme" });
  await expect(platform.getByRole("article")).toHaveCount(2);
  await expect(platform).toContainText("Argo CD");
  await expect(platform).toContainText("Harbor");
  const tools = page.getByRole("region", { name: "Outils" });
  await expect(tools.getByRole("article")).toHaveCount(1);
  await expect(tools).toContainText("Artifact repository");
});

test("every service link opens its tool in a new tab", async ({ page }) => {
  await page.goto("/services");
  const links = page
    .getByRole("main")
    .getByRole("link", { name: /s'ouvre dans un nouvel onglet/ });
  await expect(links).toHaveCount(3);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute(
      "href",
      /^https:\/\/[a-z]+\.devzone\.internal/,
    );
  }
});

test("the top bar search filters the services", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("searchbox", { name: t("topbar.search") })
    .fill("harbor");
  await page.getByRole("button", { name: t("topbar.searchSubmit") }).click();
  await expect(page).toHaveURL(/\/services\?.*harbor/i);
  const cards = page.getByRole("main").getByRole("article");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Harbor");
});

test("every base module of connected clusters shows its state and address", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      {
        name: "harbor",
        sync: "Synced",
        health: "Healthy",
        url: "https://harbor.example.org/",
      },
      { name: "kyverno", sync: "Synced", health: "Healthy" },
      { name: "traefik", sync: "OutOfSync", health: "Progressing" },
    ],
  });
  await page.goto("/services");
  const base = page.getByRole("region", { name: t("services.base.title") });
  await expect(base.getByRole("article")).toHaveCount(3);
  const link = base.getByRole("link", { name: /harbor\.example\.org/ });
  await expect(link).toHaveAttribute("href", "https://harbor.example.org/");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(base).toContainText(t("services.base.noEntry"));
  await expect(base).toContainText("http://traefik.traefik.svc");
  await expect(base).toContainText(t("base.progress.healthy"));
  await expect(base).toContainText(t("base.progress.syncing"));
});

test("a member sees no way to install or uninstall", async ({ page, mock }) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [{ name: "nexus", sync: "Synced", health: "Healthy" }],
  });
  await page.goto("/services");
  await expect(page.getByRole("region", { name: "Plateforme" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: t("offers.title") }),
  ).toHaveCount(0);
});
