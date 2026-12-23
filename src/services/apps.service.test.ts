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
  it("puts failing applications before healthy ones", () => {
    const apps = [app("a", "saine"), app("z", "panne", false)];

    expect([...apps].sort(compareApps).map((item) => item.name)).toEqual([
      "panne",
      "saine",
    ]);
  });

  it("sorts by namespace then by name for an equal state", () => {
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

  it("calls GET /api/apps on the same origin", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await getApps();

    expect(fetchMock.mock.calls[0][0]).toBe("/api/apps");
  });

  it("returns the applications sorted, failing first", async () => {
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

  it("converts the state date to a Date object", async () => {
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

  it("passes ForbiddenError on a 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "forbidden" }, 403)),
    );

    await expect(getApps()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("passes ApiError with the status on a server error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "boom" }, 500)),
    );

    const failure = getApps();

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 500 });
  });
});
