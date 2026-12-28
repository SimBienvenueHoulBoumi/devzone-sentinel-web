import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAccess } from "@/services/access.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getHistory } from "@/services/history.service";
import { NotFoundError } from "@/services/http";
import { getRepairs } from "@/services/repairs.service";
import HealthPage from "./page";
import { t } from "@/i18n/testing";

vi.mock("@/services/access.service", () => ({ getAccess: vi.fn() }));
vi.mock("@/services/events.service", () => ({
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));
vi.mock("@/services/history.service", () => ({ getHistory: vi.fn() }));
vi.mock("@/services/repairs.service", () => ({
  getRepairs: vi.fn(),
  applyRepair: vi.fn(),
  setRepairMode: vi.fn(),
}));

const show = async () =>
  render(await HealthPage({ params: Promise.resolve({ locale: "fr" }) }));

describe("HealthPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: true,
    });
    vi.mocked(getEvents).mockResolvedValue([]);
    vi.mocked(openEventStream).mockReturnValue(() => undefined);
    vi.mocked(getHistory).mockResolvedValue([]);
  });
  afterEach(cleanup);

  it("shows access denied without calling the API when canSupervise is false", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    await show();
    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
    expect(getRepairs).not.toHaveBeenCalled();
    expect(getHistory).not.toHaveBeenCalled();
  });

  it("announces a general failure and an agent offline", async () => {
    vi.mocked(getRepairs).mockResolvedValue({
      mode: "active",
      agentConnected: false,
      generalFailure: {
        reason: "node_not_ready",
        detail: "node-1",
        since: "2026-12-28T20:00:00Z",
      },
      problems: [],
    });
    await show();
    expect(
      await screen.findByText(t("health.general.node", { detail: "node-1" })),
    ).toBeDefined();
    expect(screen.getByText(t("health.agentOffline"))).toBeDefined();
    expect(screen.getByText(t("health.problems.none"))).toBeDefined();
  });

  it("says that an older console does not follow the repairs", async () => {
    vi.mocked(getRepairs).mockRejectedValue(new NotFoundError());
    await show();
    expect(await screen.findByText(t("health.unsupported"))).toBeDefined();
  });
});
