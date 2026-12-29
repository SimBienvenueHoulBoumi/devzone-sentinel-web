// Page Services vue par l'administrateur : installer, suivre, désinstaller, avec ou sans les données.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

const METRICS = t("offers.service.monitoring");
const portal = {
  name: "portal",
  sync: "Synced",
  health: "Healthy",
  url: "https://portal.lab.example.org",
};
// Même adresse que le lien « Nexus » du portail : une seule carte pour les deux.
const nexus = {
  name: "nexus",
  sync: "Synced",
  health: "Healthy",
  url: "https://nexus.devzone.internal/",
  erasable: true,
};

type Page = import("@playwright/test").Page;
const installed = (page: Page) =>
  page.getByRole("region", { name: t("services.installed") });
const offers = (page: Page) =>
  page.getByRole("region", { name: t("offers.title") });
const install = (page: Page, service: string) =>
  offers(page).getByRole("button", {
    name: t("offers.installLabel", { service }),
  });
const uninstall = (page: Page, service: string) =>
  installed(page).getByRole("button", {
    name: t("uninstall.label", { service }),
  });

test("a service is installed in one click, then moves to the installed ones", async ({
  page,
  mock,
}) => {
  // Le domaine se lit dans l'adresse d'un module en place ; 3 Gio allouables : les métriques tiennent, GitLab non.
  await mock.setBase({ allowed: true, phase: "done", modules: [portal] });
  await page.goto("/services");
  await expect(install(page, "GitLab")).toBeDisabled();
  await expect(
    offers(page).getByRole("listitem").filter({ hasText: "GitLab" }),
  ).toContainText(/Il manque .+ de mémoire/);
  await expect(install(page, "Harbor")).toHaveCount(0);

  await install(page, METRICS).click();
  const dialog = page.getByRole("dialog", {
    name: t("offers.confirmTitle", { service: METRICS }),
  });
  const sent = async () =>
    (await mock.calls()).find(
      (call) => call.method === "POST" && call.path.endsWith("/bootstrap"),
    );
  expect(await sent()).toBeUndefined();
  await dialog.getByRole("button", { name: t("offers.install") }).click();
  await expect
    .poll(async () => (await sent())?.body)
    .toEqual({ modules: ["traefik", "monitoring"], domain: "lab.example.org" });
  await expect(offers(page).getByText(t("offers.running"))).toBeVisible();

  await mock.setBase({
    phase: "applying",
    modules: [
      portal,
      { name: "monitoring", sync: "OutOfSync", health: "Progressing" },
    ],
  });
  await expect(
    installed(page).getByRole("article").filter({ hasText: METRICS }),
  ).toContainText(t("base.progress.syncing"));
  await expect(uninstall(page, METRICS)).toBeDisabled();

  await mock.setBase({
    phase: "done",
    modules: [
      portal,
      { name: "monitoring", sync: "Synced", health: "Healthy" },
    ],
  });
  await expect(offers(page).getByText(t("offers.running"))).toHaveCount(0);
  await expect(uninstall(page, METRICS)).toBeEnabled();
});

test("uninstalling keeps the data unless its erasure is confirmed by name", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, nexus],
  });
  await page.goto("/services");
  await expect(
    installed(page).getByRole("article").filter({ hasText: "Nexus" }),
  ).toHaveCount(1);
  await uninstall(page, "Nexus").click();
  const dialog = page.getByRole("dialog", {
    name: t("uninstall.title", { service: "Nexus" }),
  });
  await expect(
    dialog.getByRole("radio", { name: t("uninstall.keep") }),
  ).toBeChecked();

  await dialog.getByRole("radio", { name: t("uninstall.erase") }).check();
  const erase = dialog.getByRole("button", {
    name: t("uninstall.confirmErase"),
  });
  await expect(erase).toBeDisabled();
  const name = dialog.getByLabel(t("uninstall.typeName", { service: "Nexus" }));
  await name.fill("GitLab");
  await expect(erase).toBeDisabled();
  await name.press("Enter");
  expect((await mock.calls()).some((call) => call.method === "DELETE")).toBe(
    false,
  );
  await name.fill("Nexus");
  await erase.click();
  await expect(installed(page).getByText(t("uninstall.running"))).toBeVisible();
  await expect(uninstall(page, "Nexus")).toHaveCount(0);
  await expect(install(page, "Nexus")).toHaveCount(0);

  await mock.setBase({ phase: "done", modules: [portal] });
  await expect(install(page, "Nexus")).toBeVisible();
});

test("by default the data stays", async ({ page, mock }) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    // Agent plus ancien : il ne sait pas effacer.
    modules: [portal, { ...nexus, erasable: undefined }],
  });
  const deleted = page.waitForRequest(
    (request) => request.method() === "DELETE",
  );
  await page.goto("/services");
  await uninstall(page, "Nexus").click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("radio", { name: t("uninstall.erase") }),
  ).toBeDisabled();
  await expect(dialog).toContainText(t("uninstall.eraseUnavailable"));
  await dialog.getByRole("button", { name: t("uninstall.action") }).click();
  expect((await deleted).url()).toMatch(/\/modules\/nexus$/);
  await expect(install(page, "Nexus")).toBeVisible();
});

test("a failing service says why and can be tried again", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      portal,
      { ...nexus, health: "Degraded", message: "volume is full" },
      {
        name: "monitoring",
        sync: "Synced",
        health: "Healthy",
        attention: true,
        message: "settings changed again",
      },
    ],
  });
  await page.goto("/services");
  await expect(installed(page)).toContainText("volume is full");
  await expect(installed(page)).toContainText(t("services.attention"));
  await expect(installed(page)).toContainText("settings changed again");
  await installed(page)
    .getByRole("button", { name: t("offers.retryLabel", { service: "Nexus" }) })
    .click();
  await expect
    .poll(async () =>
      (await mock.calls()).some(
        (call) => call.method === "POST" && call.path.endsWith("/bootstrap"),
      ),
    )
    .toBe(true);
});

test("what the platform needs cannot be uninstalled", async ({
  page,
  mock,
}) => {
  await mock.setBase({ allowed: true, phase: "done", modules: [portal] });
  await page.goto("/services");
  await expect(
    installed(page).getByRole("article").filter({ hasText: "Argo CD" }),
  ).toBeVisible();
  await expect(uninstall(page, "Argo CD")).toHaveCount(0);
});

test("without consent, the block leads to the configuration", async ({
  page,
}) => {
  await page.goto("/services");
  await expect(offers(page)).toContainText(t("offers.consent"));
  await offers(page)
    .getByRole("link", { name: t("offers.configure") })
    .click();
  await expect(page).toHaveURL(/\/configuration$/);
});

test("the search filters both blocks", async ({ page, mock }) => {
  await mock.setBase({ allowed: true, phase: "done", modules: [portal] });
  await page.goto("/services?q=git");
  await expect(offers(page).getByRole("article")).toHaveCount(1);
  await expect(installed(page)).not.toContainText("Nexus");
});

test("installed and available cards share the same columns", async ({
  page,
  mock,
}) => {
  await page.setViewportSize({ width: 1360, height: 900 });
  // Nexus a un bouton, Argo CD non : leurs titres restent à la même hauteur.
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, nexus],
  });
  await page.goto("/services");
  await expect(uninstall(page, "Nexus")).toBeVisible();
  await expect(install(page, METRICS)).toBeVisible();
  const boxes = async (region: import("@playwright/test").Locator) =>
    Promise.all(
      (await region.getByRole("article").all()).map((card) =>
        card.boundingBox(),
      ),
    );
  for (const region of [installed(page), offers(page)]) {
    const titles = await Promise.all(
      (await region.getByRole("heading", { level: 3 }).all()).map((title) =>
        title.boundingBox(),
      ),
    );
    expect(titles.length).toBeGreaterThan(1);
    for (const box of titles) {
      expect(box?.y).toBeCloseTo(titles[0]?.y ?? NaN, 0);
    }
  }
  const above = await boxes(installed(page));
  const below = await boxes(offers(page));
  expect(below.length).toBeGreaterThan(1);
  for (const [index, box] of below.entries()) {
    expect(box?.x).toBeCloseTo(above[index]?.x ?? NaN, 0);
    expect(box?.width).toBeCloseTo(above[index]?.width ?? NaN, 0);
    expect(box?.height).toBeCloseTo(below[0]?.height ?? NaN, 0);
  }
});
