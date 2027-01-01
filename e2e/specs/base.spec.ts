// Socle : détection du cluster, accord du propriétaire, choix des modules dans le budget mémoire et suivi du
// déploiement module par module, depuis la fiche du cluster (Configuration).
import { expect, test } from "../support/fixtures.ts";
import { moduleText, t } from "../support/i18n.ts";

// Opens the lab-1 card and returns it.
async function openCard(page: import("@playwright/test").Page) {
  await page.goto("/configuration");
  await page.getByRole("button", { name: "lab-1" }).click();
  return page.getByRole("dialog", { name: "lab-1" });
}

test("the card shows what the agent detected", async ({ page }) => {
  const card = await openCard(page);
  const facts = card.getByLabel(t("base.detected"));
  await expect(facts).toContainText("docker-desktop");
  await expect(facts).toContainText("arm64");
  await expect(facts).toContainText("hostpath");
});

test("without consent the console only gives the opt-in command", async ({
  page,
}) => {
  const card = await openCard(page);
  await expect(card.getByText(t("base.optInTitle"))).toBeVisible();
  await expect(
    card.getByText("devzonectl agent allow-bootstrap"),
  ).toBeVisible();
  await expect(
    card.getByRole("button", { name: t("base.prepare") }),
  ).toHaveCount(0);
});

test("the base is prepared and followed module by module", async ({
  page,
  mock,
}) => {
  await mock.setBase({ allowed: true });
  const card = await openCard(page);

  // 3.5 GiB allocatable: Argo CD (1 GiB) + traefik + cert-manager fit, monitoring (2 GiB) no longer does.
  await expect(card.getByRole("checkbox", { name: /^traefik/ })).toBeChecked();
  await expect(
    card.getByRole("checkbox", { name: /^cert-manager/ }),
  ).toBeChecked();
  await expect(
    card.getByRole("checkbox", { name: /^monitoring/ }),
  ).toBeDisabled();
  await expect(card.getByRole("checkbox", { name: /^harbor/ })).toHaveCount(0);
  // L'opérateur d'organisations est proposé, décrit, et ne tient pas avec Zitadel dans 3,5 Gio.
  await expect(
    card.getByText(moduleText("devzone-org-operator").about),
  ).toBeVisible();
  await expect(
    card.getByRole("checkbox", { name: /^devzone-org-operator/ }),
  ).toBeDisabled();
  await card.getByRole("checkbox", { name: /^kyverno/ }).check();

  await card.getByRole("button", { name: t("base.prepare") }).click();
  await expect
    .poll(
      async () =>
        (await mock.calls()).find(
          (call) =>
            call.method === "POST" &&
            call.path === "/api/clusters/c1/bootstrap",
        )?.body,
    )
    .toEqual({ modules: ["traefik", "cert-manager", "kyverno"] });

  const progress = card.getByRole("list", { name: t("base.modulesProgress") });
  await expect(card.getByText(t("base.applying"))).toBeVisible();
  await expect(
    progress.getByRole("listitem").filter({ hasText: "kyverno" }),
  ).toContainText(t("base.progress.waiting"));

  await mock.setBase({
    phase: "done",
    modules: [
      { name: "traefik", sync: "Synced", health: "Healthy" },
      { name: "cert-manager", sync: "Synced", health: "Healthy" },
      { name: "kyverno", sync: "Synced", health: "Degraded" },
    ],
  });
  await expect(card.getByText(t("base.done"))).toBeVisible();
  await expect(
    progress.getByRole("listitem").filter({ hasText: "traefik" }),
  ).toContainText(t("base.progress.healthy"));
  await expect(
    progress.getByRole("listitem").filter({ hasText: "kyverno" }),
  ).toContainText(t("base.progress.degraded"));
});

test("a module brings its dependencies and asks for a domain", async ({
  page,
  mock,
}) => {
  await mock.setBase({ allowed: true });
  const card = await openCard(page);
  const prepare = card.getByRole("button", { name: t("base.prepare") });

  // 3.5 GiB: Argo CD (1) + traefik + cloudnative-pg + zitadel (1.5) fit once cert-manager is left out.
  await card.getByRole("checkbox", { name: /^cert-manager/ }).uncheck();
  await expect(
    card.getByRole("checkbox", { name: t("base.selfSigned") }),
  ).toBeDisabled();
  await card.getByRole("checkbox", { name: /^zitadel/ }).check();
  await expect(card.getByRole("checkbox", { name: /^traefik/ })).toBeChecked();
  await expect(
    card.getByRole("checkbox", { name: /^cloudnative-pg/ }),
  ).toBeChecked();

  const domain = card.getByRole("textbox", { name: t("base.domain") });
  await expect(prepare).toBeDisabled();
  await domain.fill("Not A Domain");
  await expect(card.getByText(t("base.domainInvalid"))).toBeVisible();
  await expect(prepare).toBeDisabled();
  await domain.fill("lab.example.org");
  await prepare.click();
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
      modules: ["traefik", "cloudnative-pg", "zitadel"],
      domain: "lab.example.org",
    });

  await mock.setBase({ phase: "done", modules: [] });
  await expect(card.getByText(t("base.done"))).toBeVisible();
  await expect(
    card.getByText(t("base.requestDomain", { domain: "lab.example.org" })),
  ).toBeVisible();
});

test("the admin access of generated modules stays in the cluster", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      { name: "zitadel", sync: "Synced", health: "Healthy" },
      { name: "monitoring", sync: "Synced", health: "Healthy" },
      { name: "gitlab", sync: "Synced", health: "Healthy" },
    ],
  });
  const card = await openCard(page);
  await expect(card.getByText(t("base.adminSecretsTitle"))).toBeVisible();
  await expect(
    card.getByText("kubectl -n zitadel get secret zitadel-admin -o yaml"),
  ).toBeVisible();
  await expect(
    card.getByText("kubectl -n monitoring get secret grafana-admin -o yaml"),
  ).toBeVisible();
  await expect(
    card.getByText("kubectl -n gitlab get secret gitlab-root -o yaml"),
  ).toBeVisible();
});

test("a failed install shows its cause and can be retried", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "failed",
    error: "wait for Argo CD CRDs: timeout",
    modules: [],
  });
  const card = await openCard(page);
  await expect(card.getByText(t("base.failed"))).toBeVisible();
  await expect(card.getByText("wait for Argo CD CRDs: timeout")).toBeVisible();
  await card.getByRole("button", { name: t("base.retry") }).click();
  await expect(card.getByText(t("base.applying"))).toBeVisible();
});

test("a module is removed after confirmation", async ({ page, mock }) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      { name: "traefik", sync: "Synced", health: "Healthy" },
      { name: "kyverno", sync: "Synced", health: "Healthy" },
    ],
  });
  const card = await openCard(page);
  const progress = card.getByRole("list", { name: t("base.modulesProgress") });

  await card
    .getByRole("button", { name: t("base.removeLabel", { module: "kyverno" }) })
    .click();
  const confirm = page.getByRole("dialog", {
    name: t("base.removeConfirmTitle", { module: "kyverno" }),
  });
  await confirm.getByRole("button", { name: t("base.remove") }).click();

  await expect
    .poll(async () =>
      (await mock.calls()).some(
        (call) =>
          call.method === "DELETE" &&
          call.path === "/api/clusters/c1/bootstrap/modules/kyverno",
      ),
    )
    .toBe(true);
  await expect(
    progress.getByRole("listitem").filter({ hasText: "kyverno" }),
  ).toHaveCount(0);
  await expect(
    progress.getByRole("listitem").filter({ hasText: "traefik" }),
  ).toHaveCount(1);
});

test("a service goes to sleep, then wakes up", async ({ page, mock }) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [
      { name: "traefik", sync: "Synced", health: "Healthy" },
      { name: "gitlab", sync: "Synced", health: "Healthy", canSleep: true },
    ],
  });
  const card = await openCard(page);
  const gitlab = card
    .getByRole("list", { name: t("base.modulesProgress") })
    .getByRole("listitem")
    .filter({ hasText: "gitlab" });

  await gitlab
    .getByRole("button", { name: t("base.sleepLabel", { module: "gitlab" }) })
    .click();
  await page
    .getByRole("dialog", {
      name: t("base.sleepConfirmTitle", { module: "gitlab" }),
    })
    .getByRole("button", { name: t("base.sleep") })
    .click();
  await expect(gitlab.getByText(t("base.progress.asleep"))).toBeVisible();

  await gitlab
    .getByRole("button", { name: t("base.wakeLabel", { module: "gitlab" }) })
    .click();
  await expect(gitlab.getByText(t("base.progress.healthy"))).toBeVisible();
});

test.describe("refusals", () => {
  // The browser logs the 409 answer of the platform: expected here.
  test.use({ allowedConsoleErrors: [/status of 409/] });

  test("a refused request is explained", async ({ page, mock }) => {
    await mock.setBase({ allowed: true });
    const card = await openCard(page);
    // Consent withdrawn between display and click: the platform refuses with 409.
    await mock.setBase({ allowed: false });
    await card.getByRole("button", { name: t("base.prepare") }).click();
    await expect(card.getByText(t("base.errors.notAllowed"))).toBeVisible();
  });
});

test("the domain of an installed platform cannot be changed", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    domain: "lab.example.org",
    modules: [
      { name: "traefik", sync: "Synced", health: "Healthy" },
      { name: "cloudnative-pg", sync: "Synced", health: "Healthy" },
      { name: "zitadel", sync: "Synced", health: "Progressing" },
    ],
  });
  const card = await openCard(page);
  const domain = card.getByRole("textbox", { name: t("base.domain") });
  await expect(domain).toHaveValue("lab.example.org");
  await expect(domain).toHaveAttribute("readonly");
  await expect(card.getByText(t("base.domainLocked"))).toBeVisible();
});
