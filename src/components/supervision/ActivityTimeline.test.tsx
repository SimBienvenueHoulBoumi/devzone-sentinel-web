import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { HistoryRecord, PlatformEventRecord } from "@/models";
import { mergeActivity } from "./activity";
import { ActivityTimeline } from "./ActivityTimeline";
import { t } from "@/i18n/testing";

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

describe("ActivityTimeline", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows events and repairs in one timeline", () => {
    render(
      <ActivityTimeline
        entries={mergeActivity([EVENT], [REPAIR])}
        now={new Date("2026-12-16T10:10:00Z")}
      />,
    );

    const log = screen.getByRole("log", {
      name: t("activity.timeline"),
    });
    expect(log.textContent).toContain("Deployment failing: CrashLoopBackOff");
    expect(log.textContent).toContain(
      t("apps.drawer.repairLine", {
        action: "restart",
        dryRun: "",
        result: "ok",
      }),
    );
    const links = screen.getAllByRole("link", { name: "shop/api" });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe("/applications/shop/api");
    }
  });

  it("marks a finished alert as resolved instead of critical", () => {
    render(
      <ActivityTimeline
        entries={mergeActivity(
          [
            EVENT,
            {
              ...EVENT,
              id: "43",
              time: new Date("2026-12-16T10:03:00Z"),
              kind: "app_recovered",
              severity: "info",
            },
          ],
          [],
        )}
        now={new Date("2026-12-16T10:10:00Z")}
      />,
    );

    expect(screen.getByText(t("activity.resolved"))).toBeDefined();
    expect(screen.queryByText(t("tone.critical"))).toBeNull();
  });

  it("shows the empty state when there is no entry", () => {
    render(
      <ActivityTimeline entries={[]} now={new Date("2026-12-16T10:10:00Z")} />,
    );

    expect(screen.getByText(t("activity.none"))).toBeDefined();
    expect(screen.getByText(t("activity.noneText"))).toBeDefined();
  });
});
