import { describe, expect, it } from "vitest";
import {
  clusterStatusView,
  countReadyNodes,
  formatLastSeen,
  parseLastSeen,
} from "./cluster-format";
import { createTranslator } from "@/i18n";
import { t } from "@/i18n/testing";

// Instant de référence fixe : les durées relatives ne dépendent ainsi pas de l'heure réelle.
const NOW = new Date("2026-12-16T12:00:00Z");

describe("formatLastSeen", () => {
  it("speaks the page language", () => {
    const en = createTranslator("en").t;
    expect(formatLastSeen("2026-12-16T11:55:00Z", NOW, en)).toBe("5 min ago");
    expect(formatLastSeen(null, NOW, en)).toBe("never");
  });

  it("gives a recent contact in seconds, in short form", () => {
    expect(formatLastSeen("2026-12-16T11:59:48Z", NOW, t)).toBe("il y a 12 s");
  });

  it("says just now under five seconds", () => {
    expect(formatLastSeen("2026-12-16T11:59:57Z", NOW, t)).toBe(
      t("clusters.lastSeen.now"),
    );
  });

  it("gives a contact of several minutes in minutes", () => {
    expect(formatLastSeen("2026-12-16T11:55:00Z", NOW, t)).toBe("il y a 5 min");
  });

  it("gives a contact of several hours in hours", () => {
    expect(formatLastSeen("2026-12-16T09:00:00Z", NOW, t)).toBe("il y a 3 h");
  });

  it("gives an old contact in days", () => {
    expect(formatLastSeen("2026-12-13T12:00:00Z", NOW, t)).toBe("il y a 3 j");
  });

  it("says never without contact", () => {
    expect(formatLastSeen(null, NOW, t)).toBe(t("clusters.lastSeen.never"));
  });

  it("says never for an unreadable date", () => {
    expect(formatLastSeen("pas-une-date", NOW, t)).toBe(
      t("clusters.lastSeen.never"),
    );
  });

  it("gives no negative duration for a future date", () => {
    expect(formatLastSeen("2026-12-16T12:00:30Z", NOW, t)).toBe(
      t("clusters.lastSeen.now"),
    );
  });
});

describe("parseLastSeen", () => {
  it("returns null without date, and the time in milliseconds otherwise", () => {
    expect(parseLastSeen(null)).toBeNull();
    expect(parseLastSeen("2026-12-16T11:59:48Z")).toBe(
      Date.parse("2026-12-16T11:59:48Z"),
    );
  });
});

describe("countReadyNodes", () => {
  it("counts the ready nodes over the total", () => {
    expect(
      countReadyNodes([
        { name: "node-1", ready: true },
        { name: "node-2", ready: false },
        { name: "node-3", ready: true },
      ]),
    ).toEqual({ ready: 2, total: 3 });
  });

  it("returns zero for a cluster without reported nodes", () => {
    expect(countReadyNodes([])).toEqual({ ready: 0, total: 0 });
  });
});

describe("clusterStatusView", () => {
  it("gives the label and the level of each state", () => {
    expect(clusterStatusView("connected")).toMatchObject({
      level: "ok",
      labelKey: "clusters.status.connected",
    });
    expect(clusterStatusView("unreachable")).toMatchObject({
      level: "critical",
      labelKey: "clusters.status.unreachable",
    });
    expect(clusterStatusView("pending")).toMatchObject({
      level: "info",
      labelKey: "clusters.status.pending",
    });
  });

  it("sorts risky states before healthy ones", () => {
    expect(clusterStatusView("unreachable").rank).toBeLessThan(
      clusterStatusView("pending").rank,
    );
    expect(clusterStatusView("pending").rank).toBeLessThan(
      clusterStatusView("connected").rank,
    );
  });
});
