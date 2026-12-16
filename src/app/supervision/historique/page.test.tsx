import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAccess } from "@/services/access.service";
import { getHistory } from "@/services/history.service";
import HistoryPage from "./page";

// Les services sont simulés : la page ne fait que relier droits, données et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/history.service", () => ({
  getHistory: vi.fn(),
}));

describe("HistoryPage", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getHistory).mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("affiche l'accès refusé sans charger l'historique quand canSupervise est faux", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });

    render(await HistoryPage());

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getHistory).not.toHaveBeenCalled();
  });

  it("affiche le tableau de l'historique quand le droit est accordé", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getHistory).mockResolvedValue([
      {
        time: new Date("2026-12-16T10:31:00Z"),
        namespace: "data",
        name: "base",
        kind: "StatefulSet",
        action: "restart",
        reason: "crashloop",
        result: "réussi",
        dryRun: false,
      },
    ]);

    render(await HistoryPage());

    const table = await screen.findByRole("table", {
      name: "Historique des réparations",
    });
    expect(within(table).getByText("data/base")).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "Historique", level: 1 }),
    ).toBeDefined();
  });
});
