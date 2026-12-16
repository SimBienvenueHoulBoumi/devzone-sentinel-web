import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppState } from "@/models";
import { ApiError, ForbiddenError } from "@/services/http";
import { compareApps, getApps } from "./apps.service";

// Application de test : tous les champs du contrat, avec les valeurs passées en paramètre.
function app(
  namespace: string,
  name: string,
  healthy = true,
  since = "2026-12-16T10:00:00Z",
): AppState {
  return {
    namespace,
    name,
    kind: "Deployment",
    healthy,
    reason: healthy ? "" : "crashloop",
    since,
    repairsLastHour: 0,
  };
}

// Simule une réponse JSON de l'API avec le statut donné.
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("compareApps", () => {
  it("place les applications en erreur avant les saines", () => {
    const apps = [app("a", "saine"), app("z", "panne", false)];

    expect([...apps].sort(compareApps).map((item) => item.name)).toEqual([
      "panne",
      "saine",
    ]);
  });

  it("trie par namespace puis par nom à état égal", () => {
    const apps = [app("beta", "api"), app("alpha", "web"), app("alpha", "api")];

    expect(
      [...apps]
        .sort(compareApps)
        .map((item) => `${item.namespace}/${item.name}`),
    ).toEqual(["alpha/api", "alpha/web", "beta/api"]);
  });
});

describe("getApps", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("interroge GET /api/apps sur la même origine", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await getApps();

    expect(fetchMock.mock.calls[0][0]).toBe("/api/apps");
  });

  it("renvoie les applications triées, en erreur d'abord", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse([
            app("web", "front"),
            app("data", "base", false),
            app("apps", "api"),
          ]),
        ),
    );

    const apps = await getApps();

    expect(apps.map((item) => `${item.namespace}/${item.name}`)).toEqual([
      "data/base",
      "apps/api",
      "web/front",
    ]);
  });

  it("convertit la date d'état en objet Date", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse([app("web", "front", true, "2026-12-16T10:30:00Z")]),
        ),
    );

    const [item] = await getApps();

    expect(item.since).toBeInstanceOf(Date);
    expect(item.since.toISOString()).toBe("2026-12-16T10:30:00.000Z");
  });

  it("propage ForbiddenError sur une 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "forbidden" }, 403)),
    );

    await expect(getApps()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("propage ApiError avec le statut sur une erreur serveur", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "boom" }, 500)),
    );

    const failure = getApps();

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 500 });
  });
});
