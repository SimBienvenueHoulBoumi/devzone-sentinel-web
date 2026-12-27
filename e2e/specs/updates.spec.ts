// Mises à jour : jamais d'office ; un avertissement, puis la mise à jour lancée depuis la configuration.
import { expect, test } from "../support/fixtures.ts";
import { t } from "../support/i18n.ts";

test("nothing is offered while the platform is up to date", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: t("nav.home") }),
  ).toBeVisible();
  await expect(page.getByText(t("updates.noticeText"))).toHaveCount(0);

  await page.goto("/configuration");
  const section = page.getByRole("region", { name: t("updates.title") });
  await expect(section).toContainText(t("updates.upToDateText"));
  await expect(
    section.getByRole("button", { name: t("updates.apply") }),
  ).toHaveCount(0);
});

test("an available update is announced, then applied from Configuration after a confirmation", async ({
  page,
  mock,
}) => {
  await mock.release({ agent: "v0.31.0", sentinel: "v0.27.0", web: "v0.31.0" });
  await page.goto("/");
  const notice = page.getByRole("status").filter({
    hasText: t("updates.noticeTitle"),
  });
  await expect(notice).toBeVisible();
  await notice.getByRole("link", { name: t("updates.noticeLink") }).click();

  await expect(page).toHaveURL(/\/configuration#updates$/);
  // Sur la configuration, la section remplace l'avertissement.
  await expect(page.getByText(t("updates.noticeText"))).toHaveCount(0);
  const section = page.getByRole("region", { name: t("updates.title") });
  const versions = section.getByRole("table", { name: t("updates.caption") });
  await expect(
    versions.getByRole("row").filter({ hasText: "lab-1" }),
  ).toContainText("v0.31.0");
  await expect(
    versions.getByRole("row").filter({ hasText: t("updates.web") }),
  ).toContainText(t("updates.upToDate"));

  await section.getByRole("button", { name: t("updates.apply") }).click();
  const dialog = page.getByRole("dialog", { name: t("updates.confirmTitle") });
  await expect(dialog).toContainText(t("updates.confirmText"));
  expect(
    (await mock.calls()).filter(
      (c) => c.method === "POST" && c.path === "/api/updates",
    ),
  ).toHaveLength(0);
  await dialog.getByRole("button", { name: t("updates.apply") }).click();

  await expect(section).toContainText(t("updates.upToDateText"), {
    timeout: 15_000,
  });
  await expect(
    section.getByRole("button", { name: t("updates.apply") }),
  ).toHaveCount(0);
});
