// Membres : le superadmin invite des membres, change leurs rôles, les désactive ou retire leur accès ;
// il ne peut pas se retirer lui-même l'accès.
import type { Page } from "@playwright/test";
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

function table(page: Page) {
  return page.getByRole("table", { name: t("members.table") });
}

function row(page: Page, name: string) {
  return table(page).getByRole("row").filter({ hasText: name });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/membres");
});

test("members are listed with their roles and state", async ({ page }) => {
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.members") }),
  ).toBeVisible();
  await expect(table(page).getByRole("row")).toHaveCount(4);
  await expect(row(page, "Ada Lovelace")).toContainText("Service portal");
  await expect(row(page, "Ada Lovelace")).toContainText(
    t("members.states.active"),
  );
  await expect(row(page, "Bob Martin")).toContainText(
    t("members.states.invited"),
  );
  await expect(row(page, "Platform Admin")).toContainText(
    "Platform superadmin",
  );
});

test("a member is invited after the form is validated", async ({
  page,
  mock,
}) => {
  await page.getByRole("button", { name: t("members.invite") }).click();
  const dialog = page.getByRole("dialog", { name: t("members.inviteTitle") });
  // Service portal is checked by default; empty fields are refused before any request.
  await expect(
    dialog.getByRole("checkbox", { name: /Service portal/ }),
  ).toBeChecked();
  // A service that is not installed cannot be opened to anyone.
  await expect(
    dialog.getByRole("checkbox", { name: /nexus-read/ }),
  ).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: /grafana/i })).toHaveCount(
    0,
  );
  await dialog.getByRole("button", { name: t("members.send") }).click();
  await expect(dialog.getByText(t("members.errors.email"))).toBeVisible();
  await expect(dialog.getByText(t("members.errors.givenName"))).toBeVisible();
  expect(
    (await mock.calls()).some(
      (call) => call.method === "POST" && call.path === "/api/members",
    ),
  ).toBe(false);

  await dialog
    .getByRole("textbox", { name: t("members.email") })
    .fill("grace@devzone.internal");
  await dialog
    .getByRole("textbox", { name: t("members.givenName") })
    .fill("Grace");
  await dialog
    .getByRole("textbox", { name: t("members.familyName") })
    .fill("Hopper");
  await dialog.getByRole("checkbox", { name: /Argo CD read-only/ }).check();
  await dialog.getByRole("button", { name: t("members.send") }).click();

  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByText(
      t("members.done.invited", { email: "grace@devzone.internal" }),
    ),
  ).toBeVisible();
  await expect(row(page, "Grace Hopper")).toContainText(
    t("members.states.invited"),
  );
  const post = (await mock.calls()).find(
    (call) => call.method === "POST" && call.path === "/api/members",
  );
  expect(post?.body).toEqual({
    email: "grace@devzone.internal",
    givenName: "Grace",
    familyName: "Hopper",
    roles: ["portal", "argocd-read"],
  });
});

test.describe("refusals", () => {
  // The browser logs the 409 answers of the platform: expected here.
  test.use({ allowedConsoleErrors: [/status of 409/] });

  test("an existing account is explained in the invite form", async ({
    page,
  }) => {
    await page.getByRole("button", { name: t("members.invite") }).click();
    const dialog = page.getByRole("dialog", {
      name: t("members.inviteTitle"),
    });
    await dialog
      .getByRole("textbox", { name: t("members.email") })
      .fill("ada@devzone.internal");
    await dialog
      .getByRole("textbox", { name: t("members.givenName") })
      .fill("Ada");
    await dialog
      .getByRole("textbox", { name: t("members.familyName") })
      .fill("Lovelace");
    await dialog.getByRole("button", { name: t("members.send") }).click();
    await expect(dialog.getByRole("alert")).toHaveText(
      t("members.errors.exists"),
    );
  });

  test("the superadmin cannot remove their own access", async ({ page }) => {
    await row(page, "Platform Admin")
      .getByRole("button", {
        name: t("members.removeLabel", { name: "Platform Admin" }),
      })
      .click();
    await page
      .getByRole("dialog", {
        name: t("members.removeTitle", { name: "Platform Admin" }),
      })
      .getByRole("button", { name: t("members.remove") })
      .click();
    await expect(page.getByText(t("members.errors.selfLockout"))).toBeVisible();
    await expect(row(page, "Platform Admin")).toHaveCount(1);
  });
});

test("roles are changed, then the member is deactivated and reactivated", async ({
  page,
}) => {
  await row(page, "Ada Lovelace")
    .getByRole("button", {
      name: t("members.editRolesLabel", { name: "Ada Lovelace" }),
    })
    .click();
  const dialog = page.getByRole("dialog", {
    name: t("members.editRolesTitle", { name: "Ada Lovelace" }),
  });
  await dialog.getByRole("checkbox", { name: /Argo CD read-only/ }).check();
  await dialog.getByRole("button", { name: t("members.save") }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, "Ada Lovelace")).toContainText("Argo CD read-only");

  await row(page, "Ada Lovelace")
    .getByRole("button", {
      name: t("members.deactivateLabel", { name: "Ada Lovelace" }),
    })
    .click();
  await page
    .getByRole("dialog", {
      name: t("members.deactivateTitle", { name: "Ada Lovelace" }),
    })
    .getByRole("button", { name: t("members.deactivate") })
    .click();
  await expect(row(page, "Ada Lovelace")).toContainText(
    t("members.states.inactive"),
  );

  await row(page, "Ada Lovelace")
    .getByRole("button", {
      name: t("members.reactivateLabel", { name: "Ada Lovelace" }),
    })
    .click();
  await expect(row(page, "Ada Lovelace")).toContainText(
    t("members.states.active"),
  );
});

test("a member's access is removed after confirmation", async ({ page }) => {
  await row(page, "Bob Martin")
    .getByRole("button", {
      name: t("members.removeLabel", { name: "Bob Martin" }),
    })
    .click();
  const confirm = page.getByRole("dialog", {
    name: t("members.removeTitle", { name: "Bob Martin" }),
  });
  await expect(confirm).toContainText(
    t("members.removeText", { name: "Bob Martin" }),
  );
  await confirm.getByRole("button", { name: t("members.remove") }).click();
  await expect(row(page, "Bob Martin")).toHaveCount(0);
  await expect(
    page.getByText(t("members.done.removed", { name: "Bob Martin" })),
  ).toBeVisible();
});

test.describe("access by service", () => {
  function access(page: Page, name: string, service: string) {
    return page.getByRole("combobox", {
      name: t("members.access.label", { name, service }),
    });
  }

  test.beforeEach(async ({ page }) => {
    await page.getByRole("tab", { name: t("members.tabs.access") }).click();
  });

  test("the level of a member is chosen service by service", async ({
    page,
    mock,
  }) => {
    const nexus = access(page, "Ada Lovelace", "Nexus");
    await expect(nexus).toHaveValue("");
    await nexus.selectOption("read");
    await expect(
      page.getByText(
        t("members.access.done", { name: "Ada Lovelace", service: "Nexus" }),
      ),
    ).toBeVisible();
    await expect(nexus).toHaveValue("read");
    const patch = (await mock.calls()).find((call) => call.method === "PATCH");
    expect(patch?.body).toEqual({ roles: ["portal", "nexus-read"] });
  });

  test("reducing one's own access asks first, the console stays open", async ({
    page,
    mock,
  }) => {
    await expect(access(page, "Platform Admin", "Console")).toBeDisabled();
    const nexus = access(page, "Platform Admin", "Nexus");
    await nexus.selectOption("");
    const dialog = page.getByRole("dialog", {
      name: t("members.access.confirmTitle", { service: "Nexus" }),
    });
    await dialog.getByRole("button", { name: t("members.cancel") }).click();
    await expect(nexus).toHaveValue("administer");
    expect((await mock.calls()).some((call) => call.method === "PATCH")).toBe(
      false,
    );

    await nexus.selectOption("");
    await dialog
      .getByRole("button", { name: t("members.access.confirm") })
      .click();
    await expect(nexus).toHaveValue("");
  });

  test("the last access is not removed here", async ({ page, mock }) => {
    await access(page, "Ada Lovelace", "Console").selectOption("");
    await expect(page.getByText(t("members.access.last"))).toBeVisible();
    expect((await mock.calls()).some((call) => call.method === "PATCH")).toBe(
      false,
    );
  });
});
