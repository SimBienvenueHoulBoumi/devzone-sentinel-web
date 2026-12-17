import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { HistoryRecord, PlatformEventRecord } from "@/models";
import { mergeActivity } from "./activity";
import { ActivityTimeline } from "./ActivityTimeline";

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

describe("ActivityTimeline", () => {
  afterEach(() => {
    cleanup();
  });

  it("affiche événements et réparations dans une seule chronologie", () => {
    render(
      <ActivityTimeline
        entries={mergeActivity([EVENT], [REPAIR])}
        now={new Date("2026-12-16T10:10:00Z")}
      />,
    );

    const log = screen.getByRole("log", {
      name: "Chronologie de l'activité",
    });
    expect(log.textContent).toContain(
      "Deployment en erreur : CrashLoopBackOff",
    );
    expect(log.textContent).toContain("restart : réussi");
    const links = screen.getAllByRole("link", { name: "shop/api" });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe("/applications/shop/api");
    }
  });

  it("affiche l'état vide quand il n'y a aucune entrée", () => {
    render(
      <ActivityTimeline entries={[]} now={new Date("2026-12-16T10:10:00Z")} />,
    );

    expect(screen.getByText("Aucune activité")).toBeDefined();
    expect(
      screen.getByText(
        "Les événements et les réparations apparaissent ici dès que la plateforme en signale.",
      ),
    ).toBeDefined();
  });
});
