import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformEventRecord, SupervisedApp } from "@/models";
import { getAccess } from "@/services/access.service";
import { getApps } from "@/services/apps.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getLinkGroups } from "@/services/links.service";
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
  });

  afterEach(() => {
    cleanup();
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
        .getByRole("link", { name: t("home.allServices") })
        .getAttribute("href"),
    ).toBe("/services");
    expect(screen.queryByText(t("home.latestAlerts"))).toBeNull();
    expect(screen.queryByText(t("apps.failingTitle"))).toBeNull();
    expect(screen.queryByText(t("home.health"))).toBeNull();
    expect(getApps).not.toHaveBeenCalled();
    expect(getEvents).not.toHaveBeenCalled();
  });

  it("shows the counters, the alerts and the errors to the superadmin", async () => {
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

    expect(
      screen.getByText(
        t("platform.counts", {
          label: t("platform.critical"),
          unhealthy: 1,
          total: 2,
        }),
      ),
    ).toBeDefined();
    expect(
      await screen.findByText("Deployment failing: CrashLoopBackOff"),
    ).toBeDefined();
    const table = await screen.findByRole("table", {
      name: t("apps.failingTitle"),
    });
    expect(within(table).getByText("base")).toBeDefined();
    // Compteurs : une application saine sur deux, une en erreur (valeur critique).
    const health = screen.getByText(t("home.health"), {
      selector: "p",
    }).parentElement;
    expect(health?.textContent).toContain("1/2");
    expect(health?.textContent).toContain(t("home.healthyApps"));
    const errors = screen.getByText(t("apps.failingTitle"), {
      selector: "p",
    }).parentElement;
    expect(errors?.textContent).toBe(`${t("apps.failingTitle")}1`);
    expect(within(errors as HTMLElement).getByText("1").className).toContain(
      "text-critical",
    );
    expect(
      screen.getByRole("link", { name: t("home.seeAll") }).getAttribute("href"),
    ).toBe("/activite");
    expect(
      screen
        .getByRole("link", { name: t("home.allApps") })
        .getAttribute("href"),
    ).toBe("/applications");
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

  it("shows the empty states of the alerts and the anomalies", async () => {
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

    expect(await screen.findByText(t("home.noAlert"))).toBeDefined();
    expect(screen.getByText(t("home.noAlertText"))).toBeDefined();
    expect(await screen.findByText(t("home.noError"))).toBeDefined();
    // Aucune erreur : le compteur reste à zéro, sans mise en critique.
    const errors = screen.getByText(t("apps.failingTitle"), {
      selector: "p",
    }).parentElement;
    expect(errors?.textContent).toBe(`${t("apps.failingTitle")}0`);
    expect(
      within(errors as HTMLElement).getByText("0").className,
    ).not.toContain("text-critical");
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
