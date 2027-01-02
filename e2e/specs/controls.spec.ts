// Boutons et liens : ils réagissent comme tels sur toutes les pages, dans un vrai navigateur.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

const PAGES = [
  "/",
  "/services",
  "/applications",
  "/ressources",
  "/sante",
  "/activite",
  "/membres",
  "/configuration",
];
const portal = {
  name: "portal",
  sync: "Synced",
  health: "Healthy",
  url: "https://portal.lab.example.org",
};
const nexus = {
  name: "nexus",
  sync: "Synced",
  health: "Healthy",
  url: "https://nexus.devzone.internal/",
  canSleep: true,
  asleep: true,
  erasable: true,
};

for (const path of PAGES) {
  test(`every control of ${path} shows the right pointer`, async ({
    page,
    mock,
  }) => {
    await mock.setBase({
      allowed: true,
      phase: "done",
      modules: [portal, nexus],
    });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const wrong = await page
      .locator("button, a[href], summary, select")
      .evaluateAll((controls) =>
        controls
          .filter((control) => control.getClientRects().length > 0)
          .map((control) => {
            const busy = control.getAttribute("aria-busy") === "true";
            const expected = busy
              ? "progress"
              : control.matches(":disabled")
                ? "not-allowed"
                : "pointer";
            const { cursor } = getComputedStyle(control);
            return cursor === expected
              ? null
              : `${control.outerHTML.slice(0, 120)} → ${cursor}`;
          })
          .filter((line) => line !== null),
      );
    expect(wrong).toEqual([]);
  });
}

test("a button reacts when hovered and pressed, a disabled one does not", async ({
  page,
  mock,
}) => {
  await mock.setBase({ allowed: true, phase: "done", modules: [portal] });
  await page.goto("/services");
  const look = (button: import("@playwright/test").Locator) =>
    button.evaluate((element) => {
      const { backgroundColor, filter } = getComputedStyle(element);
      return { backgroundColor, filter };
    });
  const offers = page.getByRole("region", { name: t("offers.title") });
  const buttons = offers.getByRole("button", { name: /./ });
  const active = buttons.and(page.locator(":enabled")).first();
  const disabled = buttons.and(page.locator(":disabled")).first();

  await expect(active).toBeVisible();
  const atRest = await look(active);
  await active.hover();
  await expect
    .poll(async () => (await look(active)).backgroundColor)
    .not.toBe(atRest.backgroundColor);
  await page.mouse.down();
  expect((await look(active)).filter).toBe("brightness(0.88)");
  await page.mouse.move(0, 0);
  await page.mouse.up();

  const before = await look(disabled);
  await disabled.hover({ force: true });
  await page.waitForTimeout(300);
  expect(await look(disabled)).toEqual(before);
});

test("only the button that was used shows that it is working", async ({
  page,
  mock,
}) => {
  await mock.setBase({
    allowed: true,
    phase: "done",
    modules: [portal, nexus],
  });
  await page.goto("/services");
  const wake = page.getByRole("button", {
    name: t("base.wakeLabel", { module: "Nexus" }),
  });
  // The wake-up shows in the state of the cluster a few seconds after the answer of the agent.
  const before = await (await page.request.get("/api/clusters")).json();
  const late = (url: URL) => url.pathname === "/api/clusters";
  await page.route(late, (route) => route.fulfill({ json: before }));
  await wake.click();
  await expect(wake).toHaveAttribute("aria-busy", "true");
  await expect(wake).toBeDisabled();
  // Grey, whatever the colour of the action.
  await expect(wake).toHaveCSS("background-color", "rgb(211, 223, 220)");
  await expect(page.locator('button[aria-busy="true"]')).toHaveCount(1);
  await expect(
    page.getByRole("button", {
      name: t("uninstall.label", { service: "Nexus" }),
    }),
  ).toBeDisabled();
  await page.waitForTimeout(4_000);
  await expect(wake).toHaveAttribute("aria-busy", "true");
  await page.unroute(late);
  await expect(wake).toHaveCount(0, { timeout: 15_000 });
});

test("refreshing shows a loader on the button until the data is there", async ({
  page,
}) => {
  await page.goto("/applications");
  const refresh = page.getByRole("button", { name: t("supervision.refresh") });
  await expect(page.locator("main time").first()).toBeVisible();
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/apps**", async (route) => {
    await held;
    await route.continue();
  });
  await refresh.click();
  await expect(refresh).toHaveAttribute("aria-busy", "true");
  await page.waitForTimeout(600);
  await expect(refresh).toBeDisabled();
  release();
  await expect(refresh).toBeEnabled();
});

test("a loader covers the page while it reloads", async ({ page }) => {
  await page.goto("/applications");
  const loader = page.getByText(t("common.loading"), { exact: true });
  await expect(page.locator("main time").first()).toBeVisible();
  await expect(loader).toHaveCount(0);
  await page.route(
    (url) => url.pathname === "/applications",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      await route.continue();
    },
  );
  const reloaded = page.waitForEvent("load");
  // The browser tool waits for the new page: the old one notes by itself what it shows.
  await page.evaluate((text) => {
    setInterval(() => {
      if (document.body.innerText.includes(text)) {
        sessionStorage.setItem("loader", "seen");
      }
    }, 50);
    window.location.reload();
  }, t("common.loading"));
  await reloaded;
  expect(await page.evaluate(() => sessionStorage.getItem("loader"))).toBe(
    "seen",
  );
  await expect(page.locator("main time").first()).toBeVisible();
  await expect(loader).toHaveCount(0);
});
