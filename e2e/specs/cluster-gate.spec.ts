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
    await form
      .getByRole("textbox", { name: t("setup.repoUrl") })
      .fill("https://github.com/team/config.git");
    await form.getByRole("button", { name: t("setup.generate") }).click();
    await expect(
      form.getByText(t("registration.errors.nameRequired")),
    ).toBeVisible();

    await form
      .getByRole("textbox", { name: t("setup.name") })
      .fill("Mon Cluster");
    await form
      .getByRole("textbox", { name: t("setup.repoUrl") })
      .fill("https://github.com/team/config.git");
    await form.getByRole("button", { name: t("setup.generate") }).click();
    await expect(
      form.getByText(t("registration.errors.nameFormat")),
    ).toBeVisible();

    const posts = (await mock.calls()).filter((call) => call.method === "POST");
    expect(posts).toEqual([]);
  });

  test("a valid registration shows the install command, then the services step, then the console once the base is installed", async ({
    page,
    mock,
  }) => {
    await page.goto("/");
    const form = page.getByRole("form", { name: t("clusters.connect") });
    await form.getByRole("textbox", { name: t("setup.name") }).fill("lab-2");
    await form
      .getByRole("combobox", { name: t("clusters.environment") })
      .selectOption("recette");
    await form
      .getByRole("textbox", { name: t("setup.repoUrl") })
      .fill("https://github.com/team/config.git");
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
      configRepo: { url: "https://github.com/team/config.git" },
    });

    // L'agent avance étape par étape : chaque étape franchie est cochée, la console attend le premier inventaire.
    const steps = page.getByRole("status", {
      name: t("onboarding.progressLabel"),
    });
    const step = (key: Parameters<typeof t>[0], state: string) =>
      `${t(key)}(${t(`onboarding.state.${state}` as Parameters<typeof t>[0])})`;
    await expect(steps).toContainText(
      step("onboarding.steps.tokenUsed", "current"),
    );

    await mock.connectAgent("lab-2", "tokenUsed");
    await expect(steps).toContainText(
      step("onboarding.steps.tokenUsed", "done"),
      { timeout: 10_000 },
    );
    await expect(steps).toContainText(
      step("onboarding.steps.agentConnected", "current"),
    );

    await mock.connectAgent("lab-2", "connected");
    await expect(steps).toContainText(
      step("onboarding.steps.agentConnected", "done"),
      { timeout: 10_000 },
    );
    await expect(
      page.getByRole("navigation", { name: t("nav.main") }),
    ).toHaveCount(0);

    // Premier inventaire : l'onboarding passe au choix des services, la console reste fermée.
    await mock.connectAgent("lab-2", "inventory");
    await expect(
      page.getByRole("heading", { name: t("onboarding.servicesTitle") }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole("navigation", { name: t("nav.main") }),
    ).toHaveCount(0);

    // Socle installé : la console s'ouvre.
    await mock.setBase({
      allowed: true,
      phase: "done",
      modules: [{ name: "traefik", sync: "Synced", health: "Healthy" }],
    });
    await expect(
      page.getByRole("navigation", { name: t("nav.main") }),
    ).toBeVisible({ timeout: 20_000 });
  });

  test("a private repository with Applications elsewhere is written into the command", async ({
    page,
  }) => {
    await page.goto("/");
    const form = page.getByRole("form", { name: t("clusters.connect") });
    await form
      .getByRole("textbox", { name: t("setup.repoUrl") })
      .fill("https://github.com/team/devzone-argocd.git");
    await form.getByRole("textbox", { name: t("setup.repoPath") }).fill("apps");
    await form
      .getByRole("textbox", { name: t("setup.repoNamespaces") })
      .fill("devzone-argocd");
    await form
      .getByRole("combobox", { name: t("setup.repoAccess") })
      .selectOption("token");
    await expect(
      form.getByRole("textbox", { name: t("setup.repoCredentialFile") }),
    ).toHaveValue("~/.devzone/config-repo-token");
    await form
      .getByRole("checkbox", {
        name: t("setup.repoShareCredentials", {
          prefix: "https://github.com/team/",
        }),
      })
      .check();
    await form.getByRole("button", { name: t("setup.generate") }).click();
    await expect(
      page.getByText(
        "--config-path apps --config-app-namespaces devzone-argocd --config-repo-token-file ~/.devzone/config-repo-token --config-repo-creds-prefix https://github.com/team/",
        { exact: false },
      ),
    ).toBeVisible();
  });

  test("the install instructions follow the detected system, which can be changed", async ({
    page,
  }) => {
    await page.goto("/");
    const form = page.getByRole("form", { name: t("clusters.connect") });
    await form
      .getByRole("textbox", { name: t("setup.repoUrl") })
      .fill("https://github.com/team/config.git");
    await form.getByRole("button", { name: t("setup.generate") }).click();

    const picker = page.getByRole("group", {
      name: t("onboarding.systemLabel"),
    });
    // Navigateur de test sous Linux, macOS ou Windows : le système détecté est présélectionné et signalé.
    const pressed = picker.locator('button[aria-pressed="true"]');
    await expect(pressed).toContainText(t("onboarding.detected"));

    await picker
      .getByRole("button", { name: t("onboarding.systems.windows") })
      .or(
        picker.getByRole("button", {
          name: `${t("onboarding.systems.windows")} (${t("onboarding.detected")})`,
        }),
      )
      .click();
    await expect(
      page.getByText(t("onboarding.terminal.windows")),
    ).toBeVisible();
    // Windows: the standalone devzonectl installs from PowerShell, its checksum verified by the script.
    await expect(page.getByText(/install\.ps1 \| iex$/)).toBeVisible();
    await expect(
      page.getByText("kubectl config current-context"),
    ).toBeVisible();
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
