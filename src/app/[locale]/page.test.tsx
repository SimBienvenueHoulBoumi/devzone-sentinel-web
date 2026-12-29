import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformEventRecord, SupervisedApp } from "@/models";
import { memoryStorage } from "@/hooks/memory-storage.testing";
import { getAccess } from "@/services/access.service";
import { getApps } from "@/services/apps.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getLinkGroups } from "@/services/links.service";
import { getMetrics } from "@/services/metrics.service";
import { getPlatformStatus } from "@/services/platform-status.service";
import HomePage from "./page";
import { t } from "@/i18n/testing";

// Les services sont simulés : la page ne doit que combiner droits, données et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/links.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/links.service")>();
  return {
    ...actual,
    getLinkGroups: vi.fn(),
  };
});
vi.mock("@/services/platform-status.service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/services/platform-status.service")
  >()),
  getPlatformStatus: vi.fn(),
}));
vi.mock("@/services/apps.service", () => ({
  getApps: vi.fn(),
}));
vi.mock("@/services/metrics.service", () => ({
  getMetrics: vi.fn(),
}));
vi.mock("@/services/events.service", () => ({
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));

const GROUPS = [
  {
    name: "Outils",
    links: [
      {
        name: "Grafana",
        description: "Metrics",
        group: "Outils",
        url: "https://grafana.example.com",
      },
    ],
  },
];

const APPS: SupervisedApp[] = [
  {
    namespace: "web",
    name: "front",
    kind: "Deployment",
    healthy: true,
    reason: "",
    since: new Date("2026-12-16T10:00:00Z"),
    repairsLastHour: 0,
  },
  {
    namespace: "data",
    name: "base",
    kind: "StatefulSet",
    healthy: false,
    reason: "crashloop",
    since: new Date("2026-12-16T10:30:00Z"),
    repairsLastHour: 2,
  },
];

const ALERT: PlatformEventRecord = {
  id: "42",
  time: new Date("2026-12-16T10:00:00Z"),
  source: "sentinel",
  kind: "app_unhealthy",
  severity: "critical",
  subject: "data/base",
  message: "Deployment failing: CrashLoopBackOff",
};

describe("HomePage", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getLinkGroups).mockReset();
    vi.mocked(getPlatformStatus).mockReset();
    vi.mocked(getApps).mockReset();
    vi.mocked(getEvents).mockReset();
    vi.mocked(openEventStream).mockReset();
    vi.mocked(openEventStream).mockReturnValue(() => undefined);
    vi.stubGlobal("localStorage", memoryStorage());
    vi.mocked(getMetrics).mockReset();
    vi.mocked(getMetrics).mockResolvedValue({
      metric: "memory",
      unit: "percent",
      series: [
        { labels: { scope: "node", name: "n1" }, points: [[1, 41]] },
        { labels: { scope: "node", name: "n2" }, points: [[1, 57.6]] },
      ],
    } as unknown as Awaited<ReturnType<typeof getMetrics>>);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the service shortcuts and hides the superadmin blocks for the portal only", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    vi.mocked(getLinkGroups).mockResolvedValue(GROUPS);
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "unknown",
      unhealthyCount: 0,
      total: 0,
    });

    render(await HomePage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      screen.getByRole("heading", { name: t("nav.home"), level: 1 }),
    ).toBeDefined();
    expect(screen.getByRole("link", { name: /Grafana/ })).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: t("home.allServices", { count: 1 }) })
        .getAttribute("href"),
    ).toBe("/services");
    expect(screen.queryByText(t("home.toHandle"))).toBeNull();
    expect(screen.queryByText(t("home.healthyLabel"))).toBeNull();
    expect(getApps).not.toHaveBeenCalled();
    expect(getEvents).not.toHaveBeenCalled();
  });

  it("shows four figures and one line per problem to the superadmin", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: true,
    });
    vi.mocked(getLinkGroups).mockResolvedValue(GROUPS);
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "critical",
      unhealthyCount: 1,
      total: 2,
    });
    vi.mocked(getApps).mockResolvedValue(APPS);
    vi.mocked(getEvents).mockResolvedValue([ALERT]);

    render(await HomePage({ params: Promise.resolve({ locale: "fr" }) }));

    // La même panne vient de la liste et du flux : une seule ligne, avec le message le plus parlant.
    expect(await screen.findByText(ALERT.message)).toBeDefined();
    expect(screen.queryByText("crashloop")).toBeNull();
    expect(
      screen.getByRole("link", { name: "data/base" }).getAttribute("href"),
    ).toBe("/applications/data/base");
    const figures = screen.getByRole("region", {
      name: t("home.platformState"),
    });
    // Une application en défaut : la liste rafraîchie l'emporte sur l'état lu au chargement (critique).
    expect(within(figures).getByText(t("home.state.warning"))).toBeDefined();
    expect(within(figures).getByText("1/2")).toBeDefined();
    // Mémoire : le nœud le plus chargé, pas la moyenne.
    expect(await within(figures).findByText(/58/)).toBeDefined();
    expect(
      within(figures)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/sante", "/applications", "/activite", "/ressources"]);
  });

  it("shows three problems at most, then leads to the others", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: true,
    });
    vi.mocked(getLinkGroups).mockResolvedValue(GROUPS);
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "critical",
      unhealthyCount: 5,
      total: 5,
    });
    vi.mocked(getApps).mockResolvedValue(
      [1, 2, 3, 4, 5].map((n) => ({ ...APPS[1]!, name: `base-${n}` })),
    );
    vi.mocked(getEvents).mockResolvedValue([]);

    render(await HomePage({ params: Promise.resolve({ locale: "fr" }) }));

    const all = await screen.findByRole("link", {
      name: t("home.allProblems", { count: 5 }),
    });
    expect(all.getAttribute("href")).toBe("/sante");
    expect(screen.getAllByRole("link", { name: /^data\/base-/ })).toHaveLength(
      3,
    );
  });

  it("shows four services at most, the last opened first, never a refused one", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const link = GROUPS[0]!.links[0]!;
    vi.mocked(getLinkGroups).mockResolvedValue([
      {
        name: "Outils",
        links: ["A", "B", "C", "D", "E", "F"].map((name) => ({
          ...link,
          name,
          allowed: name !== "B",
        })),
      },
    ]);
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "unknown",
      unhealthyCount: 0,
      total: 0,
    });
    window.localStorage.setItem(
      "devzone.services.recent",
      JSON.stringify(["F", "B"]),
    );

    render(await HomePage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      screen.getAllByRole("article").map((card) => card.textContent?.[0]),
    ).toEqual(["F", "A", "C", "D"]);
    expect(
      screen.getByRole("link", { name: t("home.allServices", { count: 6 }) }),
    ).toBeDefined();
  });

  it("hides on the home page an alert already recovered", async () => {
    const recovered: PlatformEventRecord = {
      ...ALERT,
      id: "43",
      time: new Date("2026-12-16T10:10:00Z"),
      kind: "app_recovered",
      severity: "info",
      message: "Deployment recovered",
    };
    const active: PlatformEventRecord = {
      ...ALERT,
      id: "44",
      subject: "web/front",
      time: new Date("2026-12-16T10:20:00Z"),
      message: "Deployment failing: OOMKilled",
    };
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: true,
    });
    vi.mocked(getLinkGroups).mockResolvedValue(GROUPS);
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "critical",
      unhealthyCount: 2,
      total: 2,
    });
    vi.mocked(getApps).mockResolvedValue(APPS);
    vi.mocked(getEvents).mockResolvedValue([active, recovered, ALERT]);

    render(await HomePage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      await screen.findByText("Deployment failing: OOMKilled"),
    ).toBeDefined();
    expect(screen.queryByText(ALERT.message)).toBeNull();
  });

  it("says in one sentence that nothing is to handle", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: true,
    });
    vi.mocked(getLinkGroups).mockResolvedValue(GROUPS);
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "healthy",
      unhealthyCount: 0,
      total: 1,
    });
    vi.mocked(getApps).mockResolvedValue([APPS[0]!]);
    vi.mocked(getEvents).mockResolvedValue([]);

    render(await HomePage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(await screen.findByText(t("home.nothing"))).toBeDefined();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows access denied without the portal right", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });

    render(await HomePage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
    expect(getLinkGroups).not.toHaveBeenCalled();
  });
});
