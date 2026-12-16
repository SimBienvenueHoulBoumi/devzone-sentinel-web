import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MetricsQuery, MetricsResponse, SupervisedApp } from "@/models";
import { getAccess } from "@/services/access.service";
import { getApps } from "@/services/apps.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getMetrics } from "@/services/metrics.service";
import SupervisionPage from "./page";

// Les services sont simulés : la page ne doit que combiner droits, données et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/apps.service", () => ({
  getApps: vi.fn(),
}));
vi.mock("@/services/metrics.service", () => ({
  getMetrics: vi.fn(),
}));
vi.mock("@/services/events.service", () => ({
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));

// Une application saine et une en erreur : la vue doit afficher le décompte et le tableau court.
const APPS: SupervisedApp[] = [
  {
    namespace: "web",
    name: "front",
    kind: "Deployment",
    healthy: true,
    reason: "",
    since: new Date("2026-12-16T10:00:00Z"),
    repairsLastHour: 0,
  },
  {
    namespace: "data",
    name: "base",
    kind: "StatefulSet",
    healthy: false,
    reason: "crashloop",
    since: new Date("2026-12-16T10:30:00Z"),
    repairsLastHour: 2,
  },
];

// Réponse de métriques d'un nœud : une série, pour les jauges et les courbes.
const NODE_RESPONSE: MetricsResponse = {
  metric: "cpu",
  unit: "percent",
  series: [
    {
      labels: { scope: "node", name: "node-1" },
      points: [[1767229200, 40]],
    },
  ],
};

// Rendu de la page côté serveur, puis contenu rendu : la page renvoie la vue d'ensemble.
// Pourquoi async : la page est une fonction serveur asynchrone qui renvoie son contenu.
async function renderPage() {
  render(await SupervisionPage());
}

describe("SupervisionPage (Vue d'ensemble)", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getApps).mockReset();
    vi.mocked(getMetrics).mockReset();
    vi.mocked(getEvents).mockReset();
    vi.mocked(openEventStream).mockReset();
    vi.mocked(openEventStream).mockReturnValue(() => undefined);
    vi.mocked(getEvents).mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("affiche l'accès refusé sans appeler l'API quand canSupervise est faux", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getApps).not.toHaveBeenCalled();
    expect(getMetrics).not.toHaveBeenCalled();
    expect(getEvents).not.toHaveBeenCalled();
    expect(openEventStream).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renvoie vers la vue complète des applications en erreur", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApps).mockResolvedValue(APPS);
    vi.mocked(getMetrics).mockResolvedValue(NODE_RESPONSE);

    await renderPage();

    const table = await screen.findByRole("table", {
      name: "Applications en erreur",
    });
    expect(within(table).getByText("base")).toBeDefined();
    const link = screen.getByRole("link", {
      name: "Voir toutes les applications",
    });
    expect(link.getAttribute("href")).toBe("/supervision/applications");
  });

  it("affiche un état vide positif quand aucune application n'est en erreur", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApps).mockResolvedValue([APPS[0]!]);
    vi.mocked(getMetrics).mockResolvedValue(NODE_RESPONSE);

    await renderPage();

    expect(
      await screen.findByText("Aucune application en erreur"),
    ).toBeDefined();
    expect(
      screen.queryByRole("table", { name: "Applications en erreur" }),
    ).toBeNull();
  });

  it("isole un panneau en échec : les autres restent affichés", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApps).mockResolvedValue(APPS);
    // La courbe CPU sur 6 h échoue ; les jauges et le tableau doivent quand même s'afficher.
    vi.mocked(getMetrics).mockImplementation(async (query: MetricsQuery) => {
      if (query.range === "6h" && query.metric === "cpu") {
        throw new Error("métriques indisponibles");
      }
      return NODE_RESPONSE;
    });

    await renderPage();

    expect(await screen.findByText("Courbe CPU : indisponible")).toBeDefined();
    expect(
      await screen.findByRole("table", { name: "Applications en erreur" }),
    ).toBeDefined();
    expect(
      screen.getAllByRole("meter", { name: "Nœud le plus sollicité" }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Derniers événements")).toBeDefined();
  });
});
