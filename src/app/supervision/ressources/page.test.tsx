import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MetricsResponse } from "@/models";
import { getAccess } from "@/services/access.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getMetrics } from "@/services/metrics.service";
import ResourcesPage from "./page";

// Les services sont simulés : la page ne doit que combiner droits, mesures et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/metrics.service", () => ({
  getMetrics: vi.fn(),
}));
vi.mock("@/services/events.service", () => ({
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));

// Réponse de métriques d'un nœud : une série, pour vérifier les jauges et les courbes.
const NODE_RESPONSE: MetricsResponse = {
  metric: "cpu",
  unit: "percent",
  series: [
    {
      labels: { scope: "node", name: "node-1" },
      points: [
        [1767229200, 40],
        [1767229230, 55],
      ],
    },
  ],
};

describe("ResourcesPage", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getMetrics).mockReset();
    vi.mocked(getEvents).mockReset();
    vi.mocked(openEventStream).mockReset();
    vi.mocked(openEventStream).mockReturnValue(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("affiche l'accès refusé sans appeler les métriques quand canSupervise est faux", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(await ResourcesPage());

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getMetrics).not.toHaveBeenCalled();
    expect(getEvents).not.toHaveBeenCalled();
    expect(openEventStream).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("affiche les jauges, les courbes et le classement quand le droit est accordé", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getMetrics).mockResolvedValue(NODE_RESPONSE);
    vi.mocked(getEvents).mockResolvedValue([]);

    render(await ResourcesPage());

    expect(
      await screen.findAllByRole("meter", { name: "node-1" }),
    ).not.toHaveLength(0);
    expect(
      screen.getByRole("heading", { name: "Ressources", level: 1 }),
    ).toBeDefined();
    expect(
      await screen.findByRole("img", { name: /Processeur, 1 h/ }),
    ).toBeDefined();
    expect(
      screen.getByRole("heading", {
        name: "Applications les plus gourmandes",
      }),
    ).toBeDefined();
  });
});
