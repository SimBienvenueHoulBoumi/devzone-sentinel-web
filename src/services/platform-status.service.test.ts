import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppState } from "@/models";
import { ApiError, ForbiddenError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";
import { computePlatformStatus } from "@/models/platform-level";
import {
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
  it("is healthy when all applications are", () => {
    expect(computePlatformStatus([app("a", true), app("b", true)])).toEqual({
      level: "healthy",
      unhealthyCount: 0,
      total: 2,
    });
  });

  it("moves to warning from one failing application", () => {
    expect(computePlatformStatus([app("a", true), app("b", false)]).level).toBe(
      "warning",
    );
  });

  it("moves to critical from three failing applications", () => {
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

  it("stays in warning with two failing applications", () => {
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
      patch: vi.fn(),
      delete: vi.fn(),
    });
  });

  it("computes the state from GET /api/apps", async () => {
    get.mockResolvedValue([app("a", true), app("b", false)]);

    const status = await getPlatformStatus();

    expect(get).toHaveBeenCalledWith("/api/apps");
    expect(status.level).toBe("warning");
  });

  it("returns unknown when the API refuses access (403)", async () => {
    get.mockRejectedValue(new ForbiddenError(403));

    expect(await getPlatformStatus()).toEqual(UNKNOWN_PLATFORM_STATUS);
  });

  it("returns critical when the API fails", async () => {
    get.mockRejectedValue(new ApiError(500, "API error (HTTP 500)"));

    expect((await getPlatformStatus()).level).toBe("critical");
  });

  it("lets an error not coming from the API go through", async () => {
    get.mockRejectedValue(new Error("configuration"));

    await expect(getPlatformStatus()).rejects.toThrow("configuration");
  });
});
