import { afterEach, describe, expect, it, vi } from "vitest";
import type { MetricsResponse } from "@/models";
import { ApiError, ForbiddenError } from "@/services/http";
import { getMetrics } from "./metrics.service";

// Réponse JSON simulée de l'API, avec le statut donné.
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

// Réponse de métriques minimale, conforme au contrat.
const EMPTY_RESPONSE: MetricsResponse = {
  metric: "cpu",
  unit: "percent",
  series: [],
};

describe("getMetrics", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls GET /api/metrics with the request parameters", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(EMPTY_RESPONSE));
    vi.stubGlobal("fetch", fetchMock);

    await getMetrics({
      metric: "cpu",
      scope: "node",
      range: "1h",
      step: "30s",
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/metrics?metric=cpu&scope=node&range=1h&step=30s",
    );
  });

  it("adds the name only when given", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(EMPTY_RESPONSE));
    vi.stubGlobal("fetch", fetchMock);

    await getMetrics({
      metric: "memory",
      scope: "app",
      name: "shop/api",
      range: "6h",
      step: "5m",
    });

    const url = new URL(fetchMock.mock.calls[0][0] as string, "http://local");
    expect(url.searchParams.get("name")).toBe("shop/api");
    expect(url.searchParams.get("metric")).toBe("memory");
    expect(url.searchParams.get("range")).toBe("6h");
  });

  it("returns the answer as the API gives it", async () => {
    const body: MetricsResponse = {
      metric: "cpu",
      unit: "percent",
      series: [
        {
          labels: { scope: "node", name: "node-1" },
          points: [[1767229200, 41.5]],
        },
      ],
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(body)));

    const result = await getMetrics({
      metric: "cpu",
      scope: "node",
      range: "1h",
      step: "30s",
    });

    expect(result).toEqual(body);
  });

  it("passes ForbiddenError on a 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "forbidden" }, 403)),
    );

    await expect(
      getMetrics({ metric: "cpu", scope: "node", range: "1h", step: "30s" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("passes ApiError with the status on an invalid request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "bad_request" }, 400)),
    );

    await expect(
      getMetrics({ metric: "cpu", scope: "node", range: "1h", step: "30s" }),
    ).rejects.toMatchObject({ status: 400, constructor: ApiError });
  });
});
