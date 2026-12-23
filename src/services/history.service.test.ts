import { afterEach, describe, expect, it, vi } from "vitest";
import type { HistoryEntry } from "@/models";
import { ForbiddenError } from "@/services/http";
import { getHistory } from "./history.service";

// Entrée d'historique de test, avec une date RFC 3339 et les autres champs du contrat.
function entry(time: string, name = "front"): HistoryEntry {
  return {
    time,
    namespace: "web",
    name,
    kind: "Deployment",
    action: "restart",
    reason: "crashloop",
    result: "ok",
    dryRun: false,
  };
}

// Simule une réponse JSON de l'API avec le statut donné.
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("getHistory", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks for 100 entries by default", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await getHistory();

    expect(fetchMock.mock.calls[0][0]).toBe("/api/history?limit=100");
  });

  it("passes on the requested limit", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await getHistory(20);

    expect(fetchMock.mock.calls[0][0]).toBe("/api/history?limit=20");
  });

  it("converts the dates and keeps the received order, newest first", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse([
            entry("2026-12-16T11:00:00Z", "recent"),
            entry("2026-12-16T09:00:00Z", "ancien"),
          ]),
        ),
    );

    const records = await getHistory();

    expect(records.map((record) => record.name)).toEqual(["recent", "ancien"]);
    expect(records[0].time).toBeInstanceOf(Date);
    expect(records[1].time.toISOString()).toBe("2026-12-16T09:00:00.000Z");
  });

  it("passes ForbiddenError on a 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "forbidden" }, 403)),
    );

    await expect(getHistory()).rejects.toBeInstanceOf(ForbiddenError);
  });
});
