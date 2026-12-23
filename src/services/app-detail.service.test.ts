import { describe, expect, it, vi } from "vitest";
import type {
  AppState,
  HistoryRecord,
  PlatformEventRecord,
  SupervisedApp,
} from "@/models";
import type { ApiClient } from "@/services/http";
import { findApp, getApp } from "./apps.service";
import { filterEventsForApp } from "./events.service";
import { filterHistoryForApp } from "./history.service";

// Application supervisée de test, avec les valeurs passées en paramètre.
function app(namespace: string, name: string): SupervisedApp {
  return {
    namespace,
    name,
    kind: "Deployment",
    healthy: true,
    reason: "",
    since: new Date("2026-12-16T10:00:00Z"),
    repairsLastHour: 0,
  };
}

// Réparation de test, rattachée à une application.
function repair(
  namespace: string,
  name: string,
  reason: string,
): HistoryRecord {
  return {
    time: new Date("2026-12-16T10:00:00Z"),
    namespace,
    name,
    kind: "Deployment",
    action: "restart",
    reason,
    result: "ok",
    dryRun: false,
  };
}

// Événement de test, dont seul le sujet et le message comptent ici.
function event(id: string, subject: string): PlatformEventRecord {
  return {
    id,
    time: new Date("2026-12-16T10:00:00Z"),
    source: "sentinel",
    kind: "app_unhealthy",
    severity: "critical",
    subject,
    message: `message ${id}`,
  };
}

describe("findApp", () => {
  it("finds the application by exact namespace and name", () => {
    const apps = [app("shop", "api"), app("web", "api")];

    expect(findApp(apps, "web", "api")).toBe(apps[1]);
  });

  it("returns undefined when the application is not in the list", () => {
    expect(findApp([app("shop", "api")], "shop", "front")).toBeUndefined();
  });
});

describe("getApp", () => {
  it("reads the list through the given client and returns the requested application", async () => {
    const states: AppState[] = [
      {
        namespace: "shop",
        name: "api",
        kind: "Deployment",
        healthy: false,
        reason: "crashloop",
        since: "2026-12-16T10:00:00Z",
        repairsLastHour: 1,
      },
    ];
    const get = vi.fn().mockResolvedValue(states);
    const api: ApiClient = {
      get,
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };

    const found = await getApp("shop", "api", api);

    expect(get).toHaveBeenCalledWith("/api/apps");
    expect(found?.since).toBeInstanceOf(Date);
    expect(found?.reason).toBe("crashloop");
  });

  it("returns undefined when the application does not exist", async () => {
    const api: ApiClient = {
      get: vi.fn().mockResolvedValue([]),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };

    expect(await getApp("shop", "absente", api)).toBeUndefined();
  });
});

describe("filterHistoryForApp", () => {
  it("keeps only the repairs of this application, in the order received", () => {
    const entries = [
      repair("shop", "api", "premier"),
      repair("shop", "front", "autre nom"),
      repair("web", "api", "autre namespace"),
      repair("shop", "api", "second"),
    ];

    const kept = filterHistoryForApp(entries, "shop", "api");

    expect(kept.map((entry) => entry.reason)).toEqual(["premier", "second"]);
  });
});

describe("filterEventsForApp", () => {
  it("keeps only the events whose subject is “namespace/name”", () => {
    const events = [
      event("3", "shop/api"),
      event("2", "node-1"),
      event("1", "shop/front"),
      event("0", "shop/api"),
    ];

    const kept = filterEventsForApp(events, "shop", "api");

    expect(kept.map((item) => item.id)).toEqual(["3", "0"]);
  });
});
