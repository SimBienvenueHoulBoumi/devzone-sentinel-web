import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/services/http";
import { getLinkGroups } from "@/services/links.service";
import PortalPage from "./page";

// Les services sont simulés : la page ne doit que combiner services et composants.
vi.mock("@/services/links.service", () => ({
  getLinkGroups: vi.fn(),
}));

describe("PortalPage", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.mocked(getLinkGroups).mockReset();
  });

  it("affiche le portail avec les groupes de liens", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue([
      {
        name: "Outils",
        links: [
          {
            name: "Grafana",
            description: "Métriques",
            group: "Outils",
            url: "https://grafana.example.com",
          },
        ],
      },
    ]);

    render(await PortalPage());

    expect(
      screen.getByRole("heading", { name: "Portail", level: 1 }),
    ).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "Outils", level: 2 }),
    ).toBeDefined();
    expect(screen.getByRole("link", { name: /Grafana/ })).toBeDefined();
  });

  it("affiche l'accès refusé quand l'API répond 403", async () => {
    vi.mocked(getLinkGroups).mockRejectedValue(new ForbiddenError());

    render(await PortalPage());

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
  });

  it("affiche un message d'erreur pour toute autre panne", async () => {
    vi.mocked(getLinkGroups).mockRejectedValue(new Error("boom"));

    render(await PortalPage());

    expect(screen.getByRole("alert")).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "Erreur", level: 1 }),
    ).toBeDefined();
  });
});
