import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout";
import { ForbiddenError } from "@/services/http";
import { getLinkGroups } from "@/services/links.service";
import PortalPage from "./page";

// Les services sont simulés : la page ne doit que combiner services et composants.
vi.mock("@/services/links.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/links.service")>();
  return {
    ...actual,
    getLinkGroups: vi.fn(),
  };
});

// Liens de test partagés par les scénarios du portail.
const groups = [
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
];

// Rendu du portail à l'intérieur de la coque, comme dans l'application réelle.
async function renderPortal(query = "") {
  const content = await PortalPage({
    searchParams: Promise.resolve({ q: query }),
  });
  return render(
    <AppShell
      platform={{ level: "healthy", unhealthyCount: 0, total: 2 }}
      rights={{ canPortal: true, canSupervise: false }}
      currentPath="/"
      defaultQuery={query}
      collapsed={false}
      onToggleCollapsed={() => undefined}
      mobileNavOpen={false}
      onMobileNavChange={() => undefined}
      breadcrumbs={[{ label: "Services" }]}
    >
      {content}
    </AppShell>,
  );
}

describe("PortalPage", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.mocked(getLinkGroups).mockReset();
  });

  it("affiche le portail dans la coque avec un panneau par groupe", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue(groups);

    await renderPortal();

    expect(screen.getByRole("banner")).toBeDefined();
    expect(
      screen.getByRole("navigation", { name: "Navigation principale" }),
    ).toBeDefined();
    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("heading", { name: "Portail", level: 1 }),
    ).toBeDefined();
    expect(within(main).getByRole("region", { name: "Outils" })).toBeDefined();
    expect(within(main).getByRole("link", { name: /Grafana/ })).toBeDefined();
  });

  it("filtre les liens selon la recherche de la barre haute", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue([
      ...groups,
      {
        name: "Code",
        links: [
          {
            name: "Gitea",
            description: "Dépôts",
            group: "Code",
            url: "https://git.example.com",
          },
        ],
      },
    ]);

    await renderPortal("gitea");

    expect(screen.queryByRole("link", { name: /Grafana/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Gitea/ })).toBeDefined();
  });

  it("affiche un état vide explicite quand la recherche ne trouve rien", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue(groups);

    await renderPortal("zzz");

    expect(screen.getByText("Aucun service ne correspond")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Effacer la recherche" }),
    ).toBeDefined();
  });

  it("affiche l'accès refusé quand l'API répond 403", async () => {
    vi.mocked(getLinkGroups).mockRejectedValue(new ForbiddenError());

    await renderPortal();

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
  });

  it("affiche une alerte critique pour toute autre panne", async () => {
    vi.mocked(getLinkGroups).mockRejectedValue(new Error("boom"));

    await renderPortal();

    expect(screen.getByRole("alert").textContent).toContain(
      "Liens indisponibles",
    );
    expect(
      screen.getByRole("heading", { name: "Portail", level: 1 }),
    ).toBeDefined();
  });
});
