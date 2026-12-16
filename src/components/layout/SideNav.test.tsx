import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SideNav } from "./SideNav";

describe("SideNav", () => {
  afterEach(() => {
    cleanup();
  });

  it("n'affiche que les entrées autorisées par les droits", () => {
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
    // Services figure deux fois (épinglé et section Portail) : toutes les occurrences pointent vers l'accueil.
    for (const link of within(nav).getAllByRole("link", { name: "Services" })) {
      expect(link.getAttribute("href")).toBe("/");
    }
    expect(within(nav).queryByText("Supervision")).toBeNull();
    expect(within(nav).queryByText("Historique")).toBeNull();
  });

  it("affiche la supervision et ses sous-entrées avec le droit de supervision", () => {
    render(
      <SideNav
        rights={{ canPortal: false, canSupervise: true }}
        currentPath="/"
        collapsed={false}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: "Navigation principale",
    });
    expect(within(nav).getByText("Supervision")).toBeDefined();
    // Applications est épinglée : elle apparaît dans « Épinglés » et dans « Supervision ».
    expect(
      within(nav).getAllByRole("link", { name: "Applications" }).length,
    ).toBeGreaterThan(0);
    expect(within(nav).getByText("Ressources")).toBeDefined();
    expect(within(nav).queryByRole("link", { name: "Services" })).toBeNull();
  });

  it("place les épinglés en tête, avant le portail", () => {
    render(
      <SideNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/"
        collapsed={false}
      />,
    );

    const titles = screen
      .getAllByText(/^(Épinglés|Portail|Supervision)$/)
      .map((node) => node.textContent);
    expect(titles).toEqual(["Épinglés", "Portail", "Supervision"]);
  });

  it("marque l'entrée de la page courante", () => {
    render(
      <SideNav
        rights={{ canPortal: true, canSupervise: true }}
        currentPath="/supervision/applications"
        collapsed={false}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: "Navigation principale",
    });
    expect(
      within(nav)
        .getAllByRole("link", { name: "Applications" })[0]
        .getAttribute("aria-current"),
    ).toBe("page");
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
      screen.getAllByRole("link", { name: "Services" }).length,
    ).toBeGreaterThan(0);
  });
});
