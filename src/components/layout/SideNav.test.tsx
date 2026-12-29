import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SideNav } from "./SideNav";
import { t } from "@/i18n/testing";

describe("SideNav", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows only Home and Services for the portal only", () => {
    render(
      <SideNav
        rights={{ canPortal: true, canSupervise: false }}
        currentPath="/"
        collapsed={false}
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
      <SideNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/"
        collapsed={false}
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

  it("groups the entries in named sections, still named once folded", () => {
    const rights = { canPortal: true, canSupervise: true };
    const { rerender } = render(
      <SideNav rights={rights} currentPath="/" collapsed={false} />,
    );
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
    rerender(<SideNav rights={rights} currentPath="/" collapsed />);
    expect(linksOf(t("nav.sections.manage"))).toEqual([
      "/membres",
      "/configuration",
    ]);
  });

  it("marks the entry of the current page, child pages included", () => {
    const { rerender } = render(
      <SideNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/applications"
        collapsed={false}
      />,
    );

    expect(
      screen
        .getByRole("link", { name: t("nav.applications") })
        .getAttribute("aria-current"),
    ).toBe("page");

    rerender(
      <SideNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/applications/shop/api"
        collapsed={false}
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

  it("collapses the navigation and calls onToggle on click", () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <SideNav
        rights={{ canPortal: true, canSupervise: false }}
        currentPath="/"
        collapsed={false}
        onToggle={onToggle}
      />,
    );

    screen.getByRole("button", { name: t("nav.collapse") }).click();
    expect(onToggle).toHaveBeenCalledTimes(1);

    rerender(
      <SideNav
        rights={{ canPortal: true, canSupervise: false }}
        currentPath="/"
        collapsed
        onToggle={onToggle}
      />,
    );

    expect(
      screen
        .getByRole("button", { name: t("nav.expand") })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    // Replié, le libellé n'est plus visible mais reste le nom accessible du lien.
    expect(
      screen
        .getByRole("link", { name: t("nav.services") })
        .getAttribute("href"),
    ).toBe("/services");
  });
});
