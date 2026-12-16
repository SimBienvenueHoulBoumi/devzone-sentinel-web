import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MetricsQuery, MetricsResponse } from "@/models";
import { getMetrics } from "@/services/metrics.service";
import { METRICS_REFRESH_INTERVAL_MS, useMetrics } from "./use-metrics";

// Les services sont simulés : le hook ne doit que piloter le rafraîchissement.
vi.mock("@/services/metrics.service", () => ({
  getMetrics: vi.fn(),
}));

// Réponse de métriques vide, suffisante pour vérifier le cycle de chargement.
const RESPONSE: MetricsResponse = {
  metric: "cpu",
  unit: "percent",
  series: [],
};

// Requête de test : nœuds, CPU, fenêtre d'une heure.
const QUERY: MetricsQuery = {
  metric: "cpu",
  scope: "node",
  range: "1h",
  step: "30s",
};

// Fixe la visibilité de l'onglet et notifie le changement, comme le navigateur le fait.
function setVisibility(state: "visible" | "hidden"): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

// Laisse passer le temps simulé et les promesses en attente, dans un act pour React.
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useMetrics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility("visible");
    vi.mocked(getMetrics).mockReset();
    vi.mocked(getMetrics).mockResolvedValue(RESPONSE);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("charge au montage puis rafraîchit toutes les 30 s", async () => {
    const { result } = renderHook(() => useMetrics(QUERY));

    await advance(0);
    expect(result.current.data).toEqual(RESPONSE);
    expect(getMetrics).toHaveBeenCalledTimes(1);

    await advance(METRICS_REFRESH_INTERVAL_MS);
    expect(getMetrics).toHaveBeenCalledTimes(2);
    expect(getMetrics).toHaveBeenLastCalledWith(QUERY);
  });

  it("met en pause quand l'onglet est caché", async () => {
    renderHook(() => useMetrics(QUERY));
    await advance(0);

    setVisibility("hidden");
    await advance(METRICS_REFRESH_INTERVAL_MS * 3);

    expect(getMetrics).toHaveBeenCalledTimes(1);
  });

  it("recharge tout de suite quand la période change et n'affiche plus l'ancienne", async () => {
    const sixHours: MetricsQuery = { ...QUERY, range: "6h", step: "5m" };
    const { result, rerender } = renderHook(
      ({ query }: { query: MetricsQuery }) => useMetrics(query),
      { initialProps: { query: QUERY } },
    );
    await advance(0);

    vi.mocked(getMetrics).mockResolvedValueOnce({
      ...RESPONSE,
      unit: "percent",
      series: [{ labels: { name: "node-2" }, points: [[1, 2]] }],
    });
    rerender({ query: sixHours });
    await advance(0);

    expect(getMetrics).toHaveBeenLastCalledWith(sixHours);
    expect(result.current.data?.series[0].labels.name).toBe("node-2");
  });

  it("arrête le rafraîchissement au démontage", async () => {
    const { unmount } = renderHook(() => useMetrics(QUERY));
    await advance(0);

    unmount();
    await advance(METRICS_REFRESH_INTERVAL_MS * 2);

    expect(getMetrics).toHaveBeenCalledTimes(1);
  });
});
