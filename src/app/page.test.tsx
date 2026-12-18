import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformEventRecord, SupervisedApp } from "@/models";
import { getAccess } from "@/services/access.service";
import { getApps } from "@/services/apps.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getLinkGroups } from "@/services/links.service";
import { getPlatformStatus } from "@/services/platform-status.service";
import HomePage from "./page";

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
        description: "Métriques",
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
  message: "Deployment en erreur : CrashLoopBackOff",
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

  it("montre les raccourcis de services et masque les blocs superadmin pour le portail seul", async () => {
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

    render(await HomePage());

    expect(
      screen.getByRole("heading", { name: "Accueil", level: 1 }),
    ).toBeDefined();
    expect(screen.getByRole("link", { name: /Grafana/ })).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "Tous les services" })
        .getAttribute("href"),
    ).toBe("/services");
    expect(screen.queryByText("Dernières alertes")).toBeNull();
    expect(screen.queryByText("Erreurs")).toBeNull();
    expect(screen.queryByText("Santé")).toBeNull();
    expect(getApps).not.toHaveBeenCalled();
    expect(getEvents).not.toHaveBeenCalled();
  });

  it("montre les compteurs, les alertes et les erreurs au superadmin", async () => {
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

    render(await HomePage());

    expect(
      screen.getByText("Plateforme critique (1/2 en défaut)"),
    ).toBeDefined();
    expect(
      await screen.findByText("Deployment en erreur : CrashLoopBackOff"),
    ).toBeDefined();
    const table = await screen.findByRole("table", {
      name: "Erreurs",
    });
    expect(within(table).getByText("base")).toBeDefined();
    // Compteurs : une application saine sur deux, une en erreur (valeur critique).
    const health = screen.getByText("Santé", { selector: "p" }).parentElement;
    expect(health?.textContent).toContain("1/2");
    expect(health?.textContent).toContain("applications en bon état");
    const errors = screen.getByText("Erreurs", { selector: "p" }).parentElement;
    expect(errors?.textContent).toBe("Erreurs1");
    expect(screen.getByText("1").className).toContain("text-critical");
    expect(
      screen.getByRole("link", { name: "Tout voir" }).getAttribute("href"),
    ).toBe("/activite");
    expect(
      screen
        .getByRole("link", { name: "Voir toutes les applications" })
        .getAttribute("href"),
    ).toBe("/applications");
  });

  it("masque sur l'accueil une alerte déjà rétablie", async () => {
    const recovered: PlatformEventRecord = {
      ...ALERT,
      id: "43",
      time: new Date("2026-12-16T10:10:00Z"),
      kind: "app_recovered",
      severity: "info",
      message: "Deployment rétabli",
    };
    const active: PlatformEventRecord = {
      ...ALERT,
      id: "44",
      subject: "web/front",
      time: new Date("2026-12-16T10:20:00Z"),
      message: "Deployment en erreur : OOMKilled",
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

    render(await HomePage());

    expect(
      await screen.findByText("Deployment en erreur : OOMKilled"),
    ).toBeDefined();
    expect(screen.queryByText(ALERT.message)).toBeNull();
  });

  it("affiche les états vides des alertes et des anomalies", async () => {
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

    render(await HomePage());

    expect(await screen.findByText("Aucune alerte")).toBeDefined();
    expect(
      screen.getByText("Les sondes signalent ici tout problème détecté."),
    ).toBeDefined();
    expect(await screen.findByText("Aucune erreur")).toBeDefined();
    // Aucune erreur : le compteur reste à zéro, sans mise en critique.
    const errors = screen.getByText("Erreurs", { selector: "p" }).parentElement;
    expect(errors?.textContent).toBe("Erreurs0");
    expect(screen.getByText("0").className).not.toContain("text-critical");
  });

  it("affiche l'accès refusé sans droit de portail", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });

    render(await HomePage());

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getLinkGroups).not.toHaveBeenCalled();
  });
});
