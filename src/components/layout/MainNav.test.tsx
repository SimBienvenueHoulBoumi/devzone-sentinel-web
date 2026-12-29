import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MainNav } from "./MainNav";
import { t } from "@/i18n/testing";

describe("MainNav", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows only Home and Services for the portal only", () => {
    render(
      <MainNav
        rights={{ canPortal: true, canSupervise: false }}
        currentPath="/"
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: t("nav.main"),
    });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      t("nav.home"),
      t("nav.services"),
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/services",
    ]);
    expect(
      within(nav).queryByRole("link", { name: t("nav.applications") }),
    ).toBeNull();
    expect(
      within(nav).queryByRole("link", { name: t("appDetail.tabResources") }),
    ).toBeNull();
    expect(
      within(nav).queryByRole("link", { name: t("nav.activity") }),
    ).toBeNull();
    expect(
      within(nav).queryByRole("link", { name: t("nav.configuration") }),
    ).toBeNull();
  });

  it("shows every entry in order for the superadmin", () => {
    render(
      <MainNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/"
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: t("nav.main"),
    });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      t("nav.home"),
      t("nav.services"),
      t("nav.health"),
      t("nav.applications"),
      t("appDetail.tabResources"),
      t("nav.activity"),
      t("nav.members"),
      t("nav.configuration"),
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/services",
      "/sante",
      "/applications",
      "/ressources",
      "/activite",
      "/membres",
      "/configuration",
    ]);
  });

  it("groups the entries in named sections, in the bar and in the drawer", () => {
    const rights = { canPortal: true, canSupervise: true };
    const { rerender } = render(<MainNav rights={rights} currentPath="/" />);
    const linksOf = (name: string) =>
      within(screen.getByRole("list", { name }))
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));
    expect(linksOf(t("nav.sections.monitor"))).toEqual([
      "/sante",
      "/applications",
      "/ressources",
      "/activite",
    ]);
    rerender(<MainNav rights={rights} currentPath="/" stacked />);
    expect(linksOf(t("nav.sections.manage"))).toEqual([
      "/membres",
      "/configuration",
    ]);
  });

  it("marks the entry of the current page, child pages included", () => {
    const { rerender } = render(
      <MainNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/applications"
      />,
    );

    expect(
      screen
        .getByRole("link", { name: t("nav.applications") })
        .getAttribute("aria-current"),
    ).toBe("page");

    rerender(
      <MainNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/applications/shop/api"
      />,
    );

    expect(
      screen
        .getByRole("link", { name: t("nav.applications") })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen
        .getByRole("link", { name: t("nav.home") })
        .getAttribute("aria-current"),
    ).toBeNull();
  });

  it("closes the drawer after a choice", () => {
    const onNavigate = vi.fn();
    render(
      <MainNav
        rights={{ canPortal: true, canSupervise: false }}
        currentPath="/"
        stacked
        onNavigate={onNavigate}
      />,
    );
    screen.getByRole("link", { name: t("nav.services") }).click();
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
