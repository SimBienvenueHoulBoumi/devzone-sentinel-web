// Santé : pannes en cours, accord donné à une action, pause et passage en automatique.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const CRASH = {
  id: "p1",
  kind: "Deployment",
  namespace: "checkout",
  name: "cart",
  cause: "crash",
  reason: "CrashLoopBackOff",
  startedAt: minutesAgo(12),
  recovering: false,
  action: "Restart",
  decision: "automatic",
};
const DISK = {
  id: "p2",
  kind: "Node",
  name: "docker-desktop",
  cause: "disk_full",
  reason: "DiskPressure",
  startedAt: minutesAgo(5),
  recovering: false,
  decision: "alert_only",
};
const ROLLBACK = {
  ...CRASH,
  id: "p3",
  namespace: "devzone-sentinel",
  name: "sentinel-web",
  cause: "image_missing",
  reason: "ImagePullBackOff",
  action: "Rollback",
  decision: "approval",
};
const REFUSED = {
  ...CRASH,
  id: "p4",
  namespace: "gitlab",
  name: "devzone-gitlab",
  cause: "out_of_memory",
  action: "SetMemory",
  decision: "approval",
  attempt: {
    action: "SetMemory",
    author: "ada",
    at: minutesAgo(1),
    state: "refused",
    reason: "repair unavailable: limit_reached",
  },
};

const problemsTable = (page: import("@playwright/test").Page) =>
  page.getByRole("table", { name: t("health.problems.title") });

test("an action is applied after a confirmation that tells its effect", async ({
  page,
  mock,
}) => {
  await mock.setRepairs({ problems: [CRASH, DISK] });
  await page.goto("/sante");
  const crash = problemsTable(page)
    .getByRole("row")
    .filter({ hasText: "checkout/cart" });
  await expect(crash).toContainText(t("health.causes.crash"));
  await expect(crash).toContainText(t("health.progress.simulation"));
  const disk = problemsTable(page)
    .getByRole("row")
    .filter({ hasText: "docker-desktop" });
  await expect(disk).toContainText(t("health.manual.disk_full"));
  await expect(disk.getByRole("button")).toHaveCount(0);

  const name = t("health.problems.applyTo", {
    action: t("health.actions.Restart"),
    target: "checkout/cart",
  });
  await crash.getByRole("button", { name }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog).toContainText(t("health.effects.Restart"));
  const posts = async () =>
    (await mock.calls()).filter((c) => c.method === "POST").map((c) => c.path);
  expect(await posts()).toEqual([]);
  await dialog
    .getByRole("button", { name: t("health.problems.apply") })
    .click();

  await expect(crash).toContainText(t("health.progress.running"));
  await expect(dialog).toHaveCount(0);
  await expect(crash.getByRole("button")).toHaveCount(0);
  expect(await posts()).toEqual(["/api/repairs/p1/apply"]);
});

test("a rollback waits for an approval, a refusal tells its reason", async ({
  page,
  mock,
}) => {
  await mock.setRepairs({ problems: [ROLLBACK, REFUSED] });
  await page.goto("/sante");
  const rows = problemsTable(page).getByRole("row");
  const refused = rows.filter({ hasText: "devzone-gitlab" });
  await expect(refused).toContainText(t("health.unavailable.limit_reached"));
  await expect(refused.getByRole("button")).toHaveCount(0);

  const web = rows.filter({ hasText: "sentinel-web" });
  await expect(web).toContainText(t("health.progress.approval"));
  await web.getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(t("health.effects.Rollback"));
  await dialog
    .getByRole("button", { name: t("health.problems.apply") })
    .click();
  await expect(web).toContainText(t("health.progress.running"));
});

test("automatic repair asks for a confirmation, pause is immediate", async ({
  page,
  mock,
}) => {
  await mock.setRepairs({ problems: [CRASH] });
  await page.goto("/sante");
  const panel = page.getByRole("region", { name: t("health.mode.title") });
  await expect(panel).toContainText(t("health.mode.simulationText"));

  await panel.getByRole("button", { name: t("health.mode.activate") }).click();
  const dialog = page.getByRole("dialog", {
    name: t("health.mode.confirmTitle"),
  });
  await expect(dialog).toContainText(t("health.mode.confirmText"));
  await expect(panel).toContainText(t("health.mode.simulationText"));
  await dialog.getByRole("button", { name: t("health.mode.activate") }).click();
  await expect(panel).toContainText(t("health.mode.activeText"));
  await expect(problemsTable(page)).toContainText(
    t("health.progress.automatic"),
  );

  await panel.getByRole("button", { name: t("health.mode.pause") }).click();
  await expect(panel).toContainText(t("health.mode.offText"));
  await expect(problemsTable(page).getByRole("button")).toHaveCount(0);
  expect(
    (await mock.calls()).filter((c) => c.method === "PUT").map((c) => c.body),
  ).toEqual([{ repair: { mode: "active" } }, { repair: { mode: "off" } }]);
});

test("a failure appears without reloading, and the history names its author", async ({
  page,
  mock,
}) => {
  await page.goto("/sante");
  await expect(page.getByText(t("health.problems.none"))).toBeVisible();
  const history = page.getByRole("table", { name: t("health.history.title") });
  await expect(history).toContainText(t("health.history.automatic"));
  await expect
    .poll(() => mock.openStreams(), { timeout: 10_000 })
    .toBeGreaterThan(0);
  await mock.setRepairs({
    problems: [CRASH],
    history: [
      {
        time: minutesAgo(1),
        namespace: "checkout",
        name: "cart",
        kind: "Deployment",
        action: "Restart",
        reason: "CrashLoopBackOff",
        result: "repaired",
        dryRun: false,
        author: "ada",
      },
    ],
  });
  // Un événement du flux suffit : la page relit les pannes et l'historique sans attendre.
  await mock.pushEvent({
    id: "e9",
    time: new Date().toISOString(),
    source: "sentinel",
    kind: "repair",
    severity: "info",
    subject: "checkout/cart",
    message: "Restart done",
  });
  await expect(problemsTable(page)).toContainText("checkout/cart");
  const first = history.getByRole("row").nth(1);
  await expect(first).toContainText("ada");
  await expect(first).toContainText(t("health.results.repaired"));
});

test.describe("lost link", () => {
  test.use({ allowedConsoleErrors: [/500/] });

  test("the last data stay on screen with their time", async ({
    page,
    mock,
  }) => {
    await mock.setRepairs({ problems: [CRASH] });
    await page.goto("/sante");
    await expect(problemsTable(page)).toContainText("checkout/cart");
    await mock.scenario({ failing: ["/api/repairs"] });
    await expect(page.getByText(t("supervision.stale"))).toBeVisible({
      timeout: 10_000,
    });
    await expect(problemsTable(page)).toContainText("checkout/cart");
  });
});
