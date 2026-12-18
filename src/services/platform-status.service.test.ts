import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppState } from "@/models";
import { ApiError, ForbiddenError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";
import {
  computePlatformStatus,
  getPlatformStatus,
  UNKNOWN_PLATFORM_STATUS,
} from "./platform-status.service";

// Client serveur simulé : chaque test fixe la réponse de GET /api/apps.
vi.mock("@/services/http/server", () => ({
  createServerApiClient: vi.fn(),
}));

// Fabrique une application de test, saine ou non.
function app(name: string, healthy: boolean): AppState {
  return {
    namespace: "ns",
    name,
    kind: "Deployment",
    healthy,
    reason: healthy ? "" : "crash",
    since: "2026-12-16T00:00:00Z",
    repairsLastHour: 0,
  };
}

describe("computePlatformStatus", () => {
  it("est sain quand toutes les applications le sont", () => {
    expect(computePlatformStatus([app("a", true), app("b", true)])).toEqual({
      level: "healthy",
      unhealthyCount: 0,
      total: 2,
    });
  });

  it("passe en attention dès une application en défaut", () => {
    expect(computePlatformStatus([app("a", true), app("b", false)]).level).toBe(
      "warning",
    );
  });

  it("passe en critique à partir de trois applications en défaut", () => {
    const apps = [
      app("a", false),
      app("b", false),
      app("c", false),
      app("d", true),
    ];

    expect(computePlatformStatus(apps)).toEqual({
      level: "critical",
      unhealthyCount: 3,
      total: 4,
    });
  });

  it("reste en attention avec deux applications en défaut", () => {
    expect(
      computePlatformStatus([app("a", false), app("b", false)]).level,
    ).toBe("warning");
  });
});

describe("getPlatformStatus", () => {
  const get = vi.fn();

  beforeEach(() => {
    get.mockReset();
    vi.mocked(createServerApiClient).mockResolvedValue({
      get,
      post: vi.fn(),
      put: vi.fn(),
    });
  });

  it("calcule l'état à partir de GET /api/apps", async () => {
    get.mockResolvedValue([app("a", true), app("b", false)]);

    const status = await getPlatformStatus();

    expect(get).toHaveBeenCalledWith("/api/apps");
    expect(status.level).toBe("warning");
  });

  it("renvoie unknown quand l'API refuse l'accès (403)", async () => {
    get.mockRejectedValue(new ForbiddenError(403));

    expect(await getPlatformStatus()).toEqual(UNKNOWN_PLATFORM_STATUS);
  });

  it("renvoie critical quand l'API est en erreur", async () => {
    get.mockRejectedValue(new ApiError(500, "Erreur de l'API (HTTP 500)"));

    expect((await getPlatformStatus()).level).toBe("critical");
  });

  it("laisse remonter une erreur qui ne vient pas de l'API", async () => {
    get.mockRejectedValue(new Error("configuration"));

    await expect(getPlatformStatus()).rejects.toThrow("configuration");
  });
});
