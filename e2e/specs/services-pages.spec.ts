// Page Services, longue liste : une page à la fois, sans jamais cacher le service que l'on vient de demander.
import catalog from "../mock-api/catalog.json" with { type: "json" };
import { expect, test } from "../support/fixtures.ts";
import { moduleText, t } from "../support/i18n.ts";

type Page = import("@playwright/test").Page;
const offered = catalog.filter((entry) => entry.offered);
const titles = offered.map((entry) => entry.title.fr);
const healthy = (name: string) => ({
  name,
  sync: "Synced",
  health: "Healthy",
  url: `https://${name}.lab.example.org`,
});

// Bloc d'une liste, sa barre et ses lignes.
function block(page: Page, key: "services.installed" | "offers.title") {
  const region = page.getByRole("region", { name: t(key) });
  const bar = region.getByRole("navigation", {
    name: t("table.paginationOf", { list: t(key) }),
  });
  return {
    region,
    bar,
    rows: region.getByRole("article"),
    goTo: (number: number) =>
      bar
        .getByRole("button", {
          name: t("table.page", { page: number }),
          exact: true,
        })
        .click(),
  };
}

test("available services are shown page by page", async ({ page, mock }) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [healthy("portal")],
  });
  await page.goto("/services");
  const offers = block(page, "offers.title");
  await expect(offers.rows).toHaveCount(5);
  await expect(offers.bar).toContainText(
    t("table.range", { start: 1, end: 5, total: titles.length }),
  );
  await offers.goTo(2);
  await expect(offers.rows).toHaveCount(titles.length - 5);
  await expect(offers.region).toContainText(titles.at(-1) ?? "");
  // A short list has no bar.
  await expect(block(page, "services.installed").bar).toHaveCount(0);

  // The search looks in every page, and its results start at the first one.
  await page.goto(`/services?q=${encodeURIComponent(titles.at(-1) ?? "")}`);
  await expect(offers.rows.first()).toContainText(titles.at(-1) ?? "");
});

test("a service just installed is shown, wherever it is listed", async ({
  page,
  mock,
}) => {
  // With the three links of the portal, a first page exactly full; light services, for the memory of lab-1.
  const before = [healthy("portal"), healthy("mysql"), healthy("rabbitmq")];
  await mock.setBase({ allowed: true, phase: "done", modules: before });
  await page.goto("/services");
  const { title } = moduleText("mongodb");
  const installed = block(page, "services.installed");
  await expect(installed.rows).toHaveCount(5);
  await expect(installed.bar).toHaveCount(0);

  await page
    .getByRole("button", { name: t("offers.installLabel", { service: title }) })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("offers.install") })
    .click();
  await mock.setBase({
    phase: "applying",
    modules: [
      ...before,
      { name: "mongodb", sync: "OutOfSync", health: "Progressing" },
    ],
  });
  await expect(installed.region).toContainText(title, { timeout: 15_000 });

  // The user stays free to look at another page.
  await installed.goTo(1);
  await expect(installed.region).not.toContainText(title);
});
