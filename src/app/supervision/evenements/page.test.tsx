import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformEventRecord } from "@/models";
import { getAccess } from "@/services/access.service";
import { getEvents, openEventStream } from "@/services/events.service";
import EventsPage from "./page";

// Les services sont simulés : la page ne fait que relier droits, flux et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/events.service", () => ({
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));

// Événement de test : une application en erreur, pour vérifier le message et la gravité lue en toutes lettres.
const EVENT: PlatformEventRecord = {
  id: "42",
  time: new Date("2026-12-16T10:00:00Z"),
  source: "sentinel",
  kind: "app_unhealthy",
  severity: "critical",
  subject: "shop/api",
  message: "Deployment en erreur : CrashLoopBackOff",
};

describe("EventsPage", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getEvents).mockReset();
    vi.mocked(openEventStream).mockReset();
    vi.mocked(openEventStream).mockReturnValue(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("affiche l'accès refusé sans appeler les événements quand canSupervise est faux", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(await EventsPage());

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getEvents).not.toHaveBeenCalled();
    expect(openEventStream).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("affiche le fil d'événements avec sa gravité quand le droit est accordé", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getEvents).mockResolvedValue([EVENT]);

    render(await EventsPage());

    expect(
      await screen.findByText("Deployment en erreur : CrashLoopBackOff"),
    ).toBeDefined();
    // « Critique » figure aussi dans le filtre : on cherche la pastille dans le fil seulement.
    expect(within(screen.getByRole("log")).getByText("Critique")).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "Événements", level: 1 }),
    ).toBeDefined();
  });
});
