import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SideNav } from "./SideNav";

describe("SideNav", () => {
  afterEach(() => {
    cleanup();
  });

  it("n'affiche que Accueil et Services pour le portail seul", () => {
    render(
      <SideNav
        rights={{ canPortal: true, canSupervise: false }}
        currentPath="/"
        collapsed={false}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: "Navigation principale",
    });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Accueil",
      "Services",
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/services",
    ]);
    expect(
      within(nav).queryByRole("link", { name: "Applications" }),
    ).toBeNull();
    expect(within(nav).queryByRole("link", { name: "Ressources" })).toBeNull();
    expect(within(nav).queryByRole("link", { name: "Activité" })).toBeNull();
    expect(
      within(nav).queryByRole("link", { name: "Configuration" }),
    ).toBeNull();
  });

  it("affiche les six entrées dans l'ordre pour le superadmin", () => {
    render(
      <SideNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/"
        collapsed={false}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: "Navigation principale",
    });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Accueil",
      "Services",
      "Applications",
      "Ressources",
      "Activité",
      "Configuration",
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/services",
      "/applications",
      "/ressources",
      "/activite",
      "/configuration",
    ]);
  });

  it("marque l'entrée de la page courante, y compris sur une page enfant", () => {
    const { rerender } = render(
      <SideNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/applications"
        collapsed={false}
      />,
    );

    expect(
      screen
        .getByRole("link", { name: "Applications" })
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
        .getByRole("link", { name: "Applications" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen
        .getByRole("link", { name: "Accueil" })
        .getAttribute("aria-current"),
    ).toBeNull();
  });

  it("replie la navigation et appelle onToggle au clic", () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <SideNav
        rights={{ canPortal: true, canSupervise: false }}
        currentPath="/"
        collapsed={false}
        onToggle={onToggle}
      />,
    );

    screen.getByRole("button", { name: "Replier la navigation" }).click();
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
        .getByRole("button", { name: "Déployer la navigation" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    // Replié, le libellé n'est plus visible mais reste le nom accessible du lien.
    expect(
      screen.getByRole("link", { name: "Services" }).getAttribute("href"),
    ).toBe("/services");
  });
});
