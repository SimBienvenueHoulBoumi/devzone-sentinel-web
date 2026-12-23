import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MetricsResponse } from "@/models";
import { getAccess } from "@/services/access.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getMetrics } from "@/services/metrics.service";
import ResourcesPage from "./page";
import { t } from "@/i18n/testing";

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

  it("shows access denied without calling the metrics when canSupervise is false", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(await ResourcesPage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
    expect(getMetrics).not.toHaveBeenCalled();
    expect(getEvents).not.toHaveBeenCalled();
    expect(openEventStream).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the gauges, the charts and the ranking when the right is granted", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getMetrics).mockResolvedValue(NODE_RESPONSE);
    vi.mocked(getEvents).mockResolvedValue([]);

    render(await ResourcesPage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      await screen.findAllByRole("meter", { name: "node-1" }),
    ).not.toHaveLength(0);
    expect(
      screen.getByRole("heading", {
        name: t("appDetail.tabResources"),
        level: 1,
      }),
    ).toBeDefined();
    expect(
      await screen.findByRole("img", { name: /Processeur, 1 h/ }),
    ).toBeDefined();
    expect(
      screen.getByRole("heading", {
        name: t("topApps.title"),
      }),
    ).toBeDefined();
  });
});
