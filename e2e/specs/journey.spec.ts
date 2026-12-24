// Parcours complet du superadmin, d'un seul tenant : connecter son cluster, ouvrir la console, accepter le
// socle, l'installer, retrouver ses services opérationnels, puis retirer un module.
// Pourquoi un seul test : chaque étape est couverte ailleurs isolément ; ici on vérifie qu'elles s'enchaînent.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test("from connecting a cluster to running then removing its services", async ({
  page,
  mock,
}) => {
  test.slow();
  await mock.scenario({ clusterConnected: false });

  // 1. Connection message: register the cluster and get the install command.
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: t("setup.title") }),
  ).toBeVisible();
  const form = page.getByRole("form", { name: t("clusters.connect") });
  await form.getByRole("textbox", { name: t("setup.name") }).fill("lab-2");
  await form
    .getByRole("textbox", { name: t("setup.repoUrl") })
    .fill("https://github.com/team/config.git");
  await form.getByRole("button", { name: t("setup.generate") }).click();
  await expect(
    page.getByText(/devzonectl agent install --platform \S+ --token e2e-token/),
  ).toBeVisible();

  // 2. The agent connects and sends its first inventory: the console opens.
  for (const stage of ["tokenUsed", "connected", "inventory"] as const) {
    await mock.connectAgent("lab-2", stage);
  }
  await expect(
    page.getByRole("navigation", { name: t("nav.main") }),
  ).toBeVisible({ timeout: 20_000 });

  // 3. The cluster card shows what was detected and asks for the owner's consent.
  await page.goto("/configuration");
  await page.getByRole("button", { name: "lab-2" }).click();
  let card = page.getByRole("dialog", { name: "lab-2" });
  await expect(card.getByLabel(t("base.detected"))).toContainText(
    "docker-desktop",
  );
  await expect(
    card.getByText("devzonectl agent allow-bootstrap"),
  ).toBeVisible();

  // 4. The owner ran allow-bootstrap: the base is chosen within the memory budget and installed.
  await mock.setBase({ allowed: true });
  await page.reload();
  await page.getByRole("button", { name: "lab-2" }).click();
  card = page.getByRole("dialog", { name: "lab-2" });
  await card.getByRole("checkbox", { name: /^kyverno/ }).check();
  await card.getByRole("button", { name: t("base.prepare") }).click();
  await expect
    .poll(
      async () =>
        (await mock.calls()).find(
          (call) =>
            call.method === "POST" &&
            call.path === "/api/clusters/r1/bootstrap",
        )?.body,
    )
    .toEqual({ modules: ["traefik", "cert-manager", "kyverno"] });
  await mock.setBase({
    phase: "done",
    modules: [
      { name: "traefik", sync: "Synced", health: "Healthy" },
      { name: "cert-manager", sync: "Synced", health: "Healthy" },
      { name: "kyverno", sync: "Synced", health: "Healthy" },
    ],
  });
  await expect(card.getByText(t("base.done"))).toBeVisible();

  // 5. The installed modules are listed as operational services.
  await page.goto("/services");
  const services = page.getByRole("region", {
    name: t("services.base.title"),
  });
  await expect(services.getByRole("article")).toHaveCount(3);
  await expect(services).toContainText("http://traefik.traefik.svc");

  // 6. A module is deactivated after confirmation and leaves the services.
  await page.goto("/configuration");
  await page.getByRole("button", { name: "lab-2" }).click();
  card = page.getByRole("dialog", { name: "lab-2" });
  await card
    .getByRole("button", { name: t("base.removeLabel", { module: "kyverno" }) })
    .click();
  await page
    .getByRole("dialog", {
      name: t("base.removeConfirmTitle", { module: "kyverno" }),
    })
    .getByRole("button", { name: t("base.remove") })
    .click();
  await expect(
    card
      .getByRole("list", { name: t("base.modulesProgress") })
      .getByRole("listitem")
      .filter({ hasText: "kyverno" }),
  ).toHaveCount(0);
  await page.goto("/services");
  await expect(services.getByRole("article")).toHaveCount(2);
  await expect(services).not.toContainText("kyverno");
});
