import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryRecord, PlatformEventRecord } from "@/models";
import { getAccess } from "@/services/access.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getHistory } from "@/services/history.service";
import ActivityPage from "./page";

// Les services sont simulés : la page ne fait que relier droits, flux, historique et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/events.service", () => ({
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));
vi.mock("@/services/history.service", () => ({
  getHistory: vi.fn(),
}));

const EVENT: PlatformEventRecord = {
  id: "42",
  time: new Date("2026-12-16T10:00:00Z"),
  source: "sentinel",
  kind: "app_unhealthy",
  severity: "critical",
  subject: "shop/api",
  message: "Deployment en erreur : CrashLoopBackOff",
};

const REPAIR: HistoryRecord = {
  time: new Date("2026-12-16T10:05:00Z"),
  namespace: "shop",
  name: "api",
  kind: "Deployment",
  action: "restart",
  reason: "crashloop",
  result: "réussi",
  dryRun: false,
};

describe("ActivityPage", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getEvents).mockReset();
    vi.mocked(openEventStream).mockReset();
    vi.mocked(openEventStream).mockReturnValue(() => undefined);
    vi.mocked(getHistory).mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("affiche l'accès refusé sans appeler l'API quand canSupervise est faux", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(await ActivityPage());

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getEvents).not.toHaveBeenCalled();
    expect(getHistory).not.toHaveBeenCalled();
    expect(openEventStream).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fusionne événements et réparations et filtre par type", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getEvents).mockResolvedValue([EVENT]);
    vi.mocked(getHistory).mockResolvedValue([REPAIR]);

    render(await ActivityPage());

    expect(
      await screen.findByText("Deployment en erreur : CrashLoopBackOff"),
    ).toBeDefined();
    const log = await screen.findByRole("log", {
      name: "Chronologie de l'activité",
    });
    expect(log.textContent).toContain("restart : réussi");
    expect(
      screen.getByRole("heading", { name: "Activité", level: 1 }),
    ).toBeDefined();

    fireEvent.click(screen.getByRole("tab", { name: "Réparations" }));

    expect(
      screen.queryByText("Deployment en erreur : CrashLoopBackOff"),
    ).toBeNull();
    expect(
      screen.getByRole("log", { name: "Chronologie de l'activité" })
        .textContent,
    ).toContain("restart : réussi");
  });

  it("affiche un état vide explicite quand il n'y a aucune activité", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getEvents).mockResolvedValue([]);
    vi.mocked(getHistory).mockResolvedValue([]);

    render(await ActivityPage());

    expect(await screen.findByText("Aucune activité")).toBeDefined();
    expect(
      screen.getByText(
        "Les événements et les réparations apparaissent ici dès que la plateforme en signale.",
      ),
    ).toBeDefined();
  });
});
