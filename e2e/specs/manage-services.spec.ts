// Page Services vue par l'administrateur : installer, suivre, désinstaller, avec ou sans les données.
import { expect, test } from "../support/fixtures.ts";
import { moduleText, t } from "../support/i18n.ts";

const METRICS = moduleText("monitoring").title;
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
// Bloc des services installés.
const installed = (page: Page) =>
  page.getByRole("region", { name: t("services.installed") });
// Bloc des services à installer.
const offers = (page: Page) =>
  page.getByRole("region", { name: t("offers.title") });
// Bouton « Installer » d'un service.
const install = (page: Page, service: string) =>
  offers(page).getByRole("button", {
    name: t("offers.installLabel", { service }),
  });
// Bouton « Désinstaller » d'un service.
const uninstall = (page: Page, service: string) =>
  installed(page).getByRole("button", {
    name: t("uninstall.label", { service }),
  });

test("a service is installed in one click, then moves to the installed ones", async ({
  page,
  mock,
}) => {
  // Le domaine se lit dans l'adresse d'un module en place ; 3,5 Gio allouables : les métriques tiennent, GitLab non.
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
  // The state of the cluster reaches the console a few seconds after the answer of the agent.
  const before = await (await page.request.get("/api/clusters")).json();
  const late = (url: URL) => url.pathname === "/api/clusters";
  await page.route(late, (route) => route.fulfill({ json: before }));
  await dialog.getByRole("button", { name: t("offers.install") }).click();
  await expect
    .poll(async () => (await sent())?.body)
    .toEqual({ modules: ["traefik", "monitoring"], domain: "lab.example.org" });
  await expect(offers(page).getByText(t("offers.running"))).toBeVisible();
  // Accepted, but nothing shows it yet: the button keeps waiting.
  await expect(install(page, METRICS)).toHaveAttribute("aria-busy", "true");
  await page.waitForTimeout(4_000);
  await expect(install(page, METRICS)).toHaveAttribute("aria-busy", "true");
  await page.unroute(late);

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

  // Everything is created, but the service does not run yet.
  await mock.setBase({
    phase: "done",
    modules: [
      portal,
      { name: "monitoring", sync: "Synced", health: "Progressing" },
    ],
  });
  await expect(offers(page).getByText(t("offers.running"))).toHaveCount(0);
  await expect(
    installed(page).getByRole("article").filter({ hasText: METRICS }),
  ).toContainText(t("services.starting"));

  await mock.setBase({
    phase: "done",
    modules: [
      portal,
      { name: "monitoring", sync: "Synced", health: "Healthy" },
    ],
  });
  await expect(installed(page).getByText(t("services.starting"))).toHaveCount(
    0,
  );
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
      {
        name: "monitoring",
        sync: "Synced",
        health: "Degraded",
        message: "volume is full",
      },
    ],
  });
  await page.goto("/services");
  await expect(installed(page)).toContainText("volume is full");
  const accepted = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith("/bootstrap"),
  );
  await installed(page)
    .getByRole("button", { name: t("offers.retryLabel", { service: METRICS }) })
    .click();
  expect((await accepted).status()).toBe(202);
  await expect(offers(page).getByText(t("offers.running"))).toBeVisible();
});

test("settings the agent cannot fix are shown on the card", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      portal,
      { ...nexus, attention: true, message: "settings changed again" },
    ],
  });
  await page.goto("/services");
  await expect(installed(page)).toContainText(t("services.attention"));
  await expect(installed(page)).toContainText("settings changed again");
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

test("installed and available services share the same compact rows", async ({
  page,
  mock,
}) => {
  await page.setViewportSize({ width: 1360, height: 900 });
  // Nexus a des boutons et des mesures, Argo CD non : aucune ligne ne s'étire pour autant.
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      portal,
      {
        ...nexus,
        version: "3.98.3",
        available: "3.99.3",
        canSleep: true,
        idleAfter: 0,
        memory: 1.4 * 1024 ** 3,
        idleSince: "2020-01-01T00:00:00Z",
      },
    ],
  });
  await page.goto("/services");
  await expect(uninstall(page, "Nexus")).toBeVisible();
  await expect(install(page, METRICS)).toBeVisible();
  const ends = new Set<number>();
  for (const region of [installed(page), offers(page)]) {
    for (const row of await region.getByRole("article").all()) {
      const box = await row.boundingBox();
      expect(box?.height).toBeLessThanOrEqual(100);
      const last = row.getByRole("button").last();
      if (await last.count()) {
        const button = await last.boundingBox();
        ends.add(Math.round((button?.x ?? 0) + (button?.width ?? 0)));
      }
    }
  }
  // Les derniers boutons finissent tous au même endroit.
  expect(ends.size).toBe(1);
});

const outdated = {
  ...nexus,
  version: "3.98.3",
  available: "3.99.3",
  security: true,
};
const update = (page: Page) =>
  installed(page).getByRole("button", {
    name: t("serviceUpdate.label", { service: "Nexus", version: "3.99.3" }),
  });

test("a service is updated after an agreement, and its steps are shown", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, outdated],
  });
  await page.goto("/services");
  const card = installed(page)
    .getByRole("article")
    .filter({ hasText: "Nexus" });
  await expect(card).toContainText(
    t("serviceUpdate.version", { version: "3.98.3" }),
  );
  await expect(card).toContainText(t("serviceUpdate.security"));
  await update(page).click();
  const dialog = page.getByRole("dialog", {
    name: t("serviceUpdate.title", { service: "Nexus" }),
  });
  await expect(dialog).toContainText("3.99.3");
  const sent = async () =>
    (await mock.calls()).filter(
      (call) => call.method === "PUT" && call.path.endsWith("/nexus/version"),
    );
  await dialog.getByRole("button", { name: t("common.cancel") }).click();
  expect(await sent()).toHaveLength(0);

  await update(page).click();
  await dialog.getByRole("button", { name: t("serviceUpdate.action") }).click();
  await expect
    .poll(async () => (await sent()).map((call) => call.body))
    .toEqual([{ to: "new" }]);
  await expect(card).toContainText(t("serviceUpdate.steps.stopping"));
  await expect(uninstall(page, "Nexus")).toHaveCount(0);
  // Nothing else starts meanwhile, and the page does not announce an installation.
  await expect(install(page, METRICS)).toBeDisabled();
  await expect(offers(page).getByText(t("offers.running"))).toHaveCount(0);

  await mock.setBase({
    phase: "done",
    modules: [
      portal,
      { ...outdated, update: { step: "starting", to: "3.99.3" } },
    ],
  });
  await expect(card).toContainText(
    t("serviceUpdate.steps.starting", { version: "3.99.3" }),
  );
  await mock.setBase({
    phase: "done",
    modules: [portal, { ...nexus, version: "3.99.3", previous: "3.98.3" }],
  });
  await expect(card).toContainText(
    t("serviceUpdate.version", { version: "3.99.3" }),
  );
  await expect(update(page)).toHaveCount(0);

  await card
    .getByRole("button", {
      name: t("serviceUpdate.backLabel", {
        service: "Nexus",
        version: "3.98.3",
      }),
    })
    .click();
  const back = page.getByRole("dialog");
  await expect(back).toContainText(
    t("serviceUpdate.backText", { service: "Nexus" }),
  );
  await back
    .getByRole("button", {
      name: t("serviceUpdate.back", { version: "3.98.3" }),
    })
    .click();
  await expect
    .poll(async () => (await sent()).map((call) => call.body))
    .toEqual([{ to: "new" }, { to: "previous" }]);
});

test("the version to install is chosen among the ones the agent offers", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, { ...outdated, choices: ["3.99.3", "3.99.2"] }],
  });
  await page.goto("/services");
  await update(page).click();
  const dialog = page.getByRole("dialog");
  const choice = dialog.getByLabel(t("serviceUpdate.choose"));
  await expect(choice).toHaveValue("3.99.3");
  await expect(choice.locator("option")).toHaveCount(2);
  await choice.selectOption("3.99.2");
  await expect(dialog).toContainText(
    t("serviceUpdate.text", { service: "Nexus", from: "3.98.3", to: "3.99.2" }),
  );
  await dialog.getByRole("button", { name: t("serviceUpdate.action") }).click();
  await expect
    .poll(async () =>
      (await mock.calls())
        .filter((call) => call.path.endsWith("/nexus/version"))
        .map((call) => call.body),
    )
    .toEqual([{ to: "3.99.2" }]);
});

test("a failed update says why and can be tried again", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      portal,
      {
        ...outdated,
        update: {
          step: "failed",
          to: "3.99.3",
          error: "not enough free space",
        },
      },
    ],
  });
  await page.goto("/services");
  await expect(installed(page)).toContainText(
    t("serviceUpdate.failed", {
      version: "3.99.3",
      reason: "not enough free space",
    }),
  );
  await expect(update(page)).toBeEnabled();
});

test("an older agent reports no version: nothing is offered", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, nexus],
  });
  await page.goto("/services");
  await expect(uninstall(page, "Nexus")).toBeVisible();
  await expect(installed(page)).not.toContainText("Version");
  await expect(update(page)).toHaveCount(0);
});

test("a service is put to sleep, set and woken up from its card", async ({
  page,
  mock,
}) => {
  const gitlab = {
    name: "gitlab",
    sync: "Synced",
    health: "Healthy",
    canSleep: true,
    canEconomize: true,
    idleAfter: 0,
    memory: 3.5 * 1024 ** 3,
    idleSince: "2020-01-01T00:00:00Z",
  };
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, gitlab],
  });
  await page.goto("/services");
  const card = installed(page)
    .getByRole("article")
    .filter({ hasText: "GitLab" });
  await expect(card).toContainText("3,5");
  const sent = async (action: string) =>
    (await mock.calls())
      .filter(
        (call) => call.method === "PUT" && call.path.endsWith(`/${action}`),
      )
      .map((call) => call.body);

  // A large service nobody uses is pointed out, with what to do.
  await installed(page)
    .getByRole("button", { name: t("memory.schedule") })
    .click();
  const dialog = page.getByRole("dialog", {
    name: t("memory.title", { service: "GitLab" }),
  });
  await expect(
    dialog.getByRole("button", { name: t("memory.save") }),
  ).toBeDisabled();
  await dialog.getByLabel(t("memory.automatic")).selectOption("7200");
  await dialog.getByLabel(t("memory.economy")).check();
  await dialog.getByRole("button", { name: t("memory.save") }).click();
  await expect
    .poll(() => sent("settings"))
    .toEqual([{ idleAfter: 7200, economy: true }]);
  await expect(
    installed(page).getByRole("button", { name: t("memory.schedule") }),
  ).toHaveCount(0);

  const manage = card.getByRole("button", {
    name: t("memory.manageLabel", { service: "GitLab" }),
  });
  await expect(manage).toBeEnabled();
  await manage.click();
  await expect(dialog.getByLabel(t("memory.automatic"))).toHaveValue("7200");
  await dialog.getByRole("button", { name: t("memory.sleepNow") }).click();
  await expect.poll(() => sent("standby")).toEqual([{ asleep: true }]);
  await expect(card).toContainText(t("memory.freedHeld"));
  await card
    .getByRole("button", { name: t("base.wakeLabel", { module: "GitLab" }) })
    .click();
  await expect
    .poll(() => sent("standby"))
    .toEqual([{ asleep: true }, { asleep: false }]);
  await expect(card).not.toContainText(t("memory.freedHeld"));
});

test("the automatic memory management is shown, set, and left for one service", async ({
  page,
  mock,
}) => {
  const memory = {
    automatic: true,
    limit: 70,
    used: 12 * 1024 ** 3,
    total: 16 * 1024 ** 3,
  };
  const gitlab = {
    name: "gitlab",
    sync: "Synced",
    health: "Healthy",
    canSleep: true,
    canEconomize: true,
    automatic: true,
    economy: true,
    idleAfter: 1800,
  };
  await mock.setBase({
    allowed: true,
    phase: "done",
    memory,
    modules: [portal, gitlab],
  });
  await page.goto("/services");
  const line = page.getByRole("region", { name: t("memory.clusterTitle") });
  await expect(line.getByRole("meter")).toHaveAttribute("aria-valuenow", "75");
  await expect(line).toContainText(t("memory.policyOver", { limit: 70 }));
  const sent = async (end: string) =>
    (await mock.calls())
      .filter((call) => call.method === "PUT" && call.path.endsWith(end))
      .map((call) => call.body);

  await line.getByRole("button", { name: t("memory.policyLabel") }).click();
  const policy = page.getByRole("dialog", { name: t("memory.policyTitle") });
  const save = { name: t("memory.save") };
  await expect(policy.getByRole("button", save)).toBeDisabled();
  await policy.getByLabel(t("memory.limit")).selectOption("80");
  await policy.getByRole("button", save).click();
  await expect
    .poll(() => sent("/memory"))
    .toEqual([{ automatic: true, limit: 80 }]);
  await expect(line).toContainText(t("memory.policyOn", { limit: 80 }));

  // One service leaves the automatic management, then comes back to it.
  const manage = installed(page).getByRole("button", {
    name: t("memory.manageLabel", { service: "GitLab" }),
  });
  await expect(manage).toBeEnabled();
  await manage.click();
  const dialog = page.getByRole("dialog", {
    name: t("memory.title", { service: "GitLab" }),
  });
  const sleep = dialog.getByLabel(t("memory.automatic"));
  await expect(sleep).toHaveValue("auto");
  await expect(dialog.getByLabel(t("memory.economy"))).toHaveCount(0);
  await sleep.selectOption("0");
  await dialog.getByRole("button", save).click();
  await expect
    .poll(() => sent("/settings"))
    .toEqual([{ idleAfter: 0, economy: true }]);
  await expect(manage).toBeEnabled();
  await manage.click();
  await expect(sleep).toHaveValue("0");
  await sleep.selectOption("auto");
  await dialog.getByRole("button", save).click();
  await expect
    .poll(() => sent("/settings"))
    .toEqual([{ idleAfter: 0, economy: true }, { automatic: true }]);

  // Turned off, the line says what it means.
  const govern = line.getByRole("button", { name: t("memory.policyLabel") });
  await expect(govern).toBeEnabled();
  await govern.click();
  await policy.getByLabel(t("memory.policy")).uncheck();
  await policy.getByRole("button", save).click();
  await expect(line).toContainText(t("memory.policyOff"));
});

test("an older agent shows no memory and no setting", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, nexus],
  });
  await page.goto("/services");
  await expect(uninstall(page, "Nexus")).toBeVisible();
  await expect(
    installed(page).getByRole("button", {
      name: t("memory.manageLabel", { service: "Nexus" }),
    }),
  ).toHaveCount(0);
});

test("only a service that fell asleep by itself opens with a visit", async ({
  page,
  mock,
}) => {
  for (const wakesOnVisit of [false, true]) {
    await mock.setBase({
      allowed: true,
      phase: "done",
      modules: [
        portal,
        {
          ...nexus,
          canSleep: true,
          idleAfter: 7200,
          asleep: true,
          wakesOnVisit,
        },
      ],
    });
    await page.goto("/services");
    const row = installed(page)
      .getByRole("article")
      .filter({
        has: page.getByRole("heading", { name: "Nexus" }),
      });
    await expect(
      row.getByText(t(wakesOnVisit ? "memory.freed" : "memory.freedHeld")),
    ).toBeVisible();
    await expect(row.getByRole("link")).toHaveCount(wakesOnVisit ? 1 : 0);
  }
});

test("the access of an application to a database is read from its own window", async ({
  page,
  mock,
}) => {
  const mysql = {
    name: "mysql",
    sync: "Synced",
    health: "Healthy",
    version: "9.7.4",
    canSleep: true,
    erasable: true,
  };
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, mysql, nexus],
  });
  await page.goto("/services");
  const connect = (service: string) =>
    installed(page).getByRole("button", {
      name: t("connection.label", { service }),
    });
  await expect(connect("Nexus")).toHaveCount(0);
  await connect("MySQL").click();
  const dialog = page.getByRole("dialog", {
    name: t("connection.title", { service: "MySQL" }),
  });
  await expect(dialog).toContainText(
    `DATABASE_URL="mysql://root:<${t("connection.password")}>@devzone-mysql.mysql.svc.cluster.local:3306/app"`,
  );
  await dialog.getByRole("tab", { name: t("connection.machine") }).click();
  await expect(dialog).toContainText(
    "kubectl -n mysql port-forward svc/devzone-mysql 3306:3306",
  );
  await expect(dialog).toContainText("@localhost:3306/app");
  await page.keyboard.press("Escape");
  await expect(connect("MySQL")).toBeFocused();
});

test("a service that devzone did not install is shown, without any action", async ({
  page,
  mock,
}) => {
  const outside = { sync: "External", health: "Healthy" };
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      portal,
      { name: "monitoring", ...outside, message: "monitoring/prometheus" },
      { name: "cert-manager", ...outside },
    ],
  });
  await page.goto("/services");
  const row = installed(page).getByRole("article").filter({ hasText: METRICS });
  await expect(row).toContainText(t("services.outside"));
  await expect(row).toContainText("monitoring/prometheus");
  await expect(row.getByRole("button")).toHaveCount(0);
  await expect(install(page, METRICS)).toHaveCount(0);
  // A module the platform needs stays out of this page.
  await expect(installed(page).getByText("cert-manager")).toHaveCount(0);
});
