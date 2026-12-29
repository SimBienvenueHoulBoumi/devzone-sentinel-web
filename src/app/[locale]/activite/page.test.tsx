import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryRecord, PlatformEventRecord } from "@/models";
import { getAccess } from "@/services/access.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getHistory } from "@/services/history.service";
import ActivityPage from "./page";
import { t } from "@/i18n/testing";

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
  message: "Deployment failing: CrashLoopBackOff",
};

const REPAIR: HistoryRecord = {
  time: new Date("2026-12-16T10:05:00Z"),
  namespace: "shop",
  name: "api",
  kind: "Deployment",
  action: "restart",
  reason: "crashloop",
  result: "ok",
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

  it("shows access denied without calling the API when canSupervise is false", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(await ActivityPage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
    expect(getEvents).not.toHaveBeenCalled();
    expect(getHistory).not.toHaveBeenCalled();
    expect(openEventStream).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("merges events and repairs and filters by type", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getEvents).mockResolvedValue([EVENT]);
    vi.mocked(getHistory).mockResolvedValue([REPAIR]);

    render(await ActivityPage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(
      await screen.findByText("Deployment failing: CrashLoopBackOff"),
    ).toBeDefined();
    const log = await screen.findByRole("log", {
      name: t("activity.timeline"),
    });
    expect(log.textContent).toContain(
      t("apps.drawer.repairLine", {
        action: "restart",
        dryRun: "",
        result: "ok",
      }),
    );
    expect(
      screen.getByRole("heading", { name: t("nav.activity"), level: 1 }),
    ).toBeDefined();

    fireEvent.click(
      screen.getByRole("tab", { name: t("activity.typeRepairs") }),
    );

    expect(
      screen.queryByText("Deployment failing: CrashLoopBackOff"),
    ).toBeNull();
    expect(
      screen.getByRole("log", { name: t("activity.timeline") }).textContent,
    ).toContain(
      t("apps.drawer.repairLine", {
        action: "restart",
        dryRun: "",
        result: "ok",
      }),
    );
  });

  it("splits a long history into pages and goes back to the first on a filter", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getEvents).mockResolvedValue(
      Array.from({ length: 45 }, (_, index) => ({
        ...EVENT,
        id: String(index + 1),
        subject: `shop/app-${index + 1}`,
      })),
    );
    vi.mocked(getHistory).mockResolvedValue([]);

    render(await ActivityPage({ params: Promise.resolve({ locale: "fr" }) }));

    await screen.findByRole("navigation", { name: t("table.pagination") });
    expect(screen.getAllByRole("listitem")).toHaveLength(20);
    fireEvent.click(
      screen.getByRole("button", { name: t("table.page", { page: 3 }) }),
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    fireEvent.click(screen.getByRole("tab", { name: t("tone.critical") }));
    expect(screen.getAllByRole("listitem")).toHaveLength(20);
    expect(
      screen
        .getByRole("button", { name: t("table.page", { page: 1 }) })
        .getAttribute("aria-current"),
    ).toBe("page");
  });

  it("shows an explicit empty state when there is no activity", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getEvents).mockResolvedValue([]);
    vi.mocked(getHistory).mockResolvedValue([]);

    render(await ActivityPage({ params: Promise.resolve({ locale: "fr" }) }));

    expect(await screen.findByText(t("activity.none"))).toBeDefined();
    expect(screen.getByText(t("activity.noneText"))).toBeDefined();
  });
});
