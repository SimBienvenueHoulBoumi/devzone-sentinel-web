import { describe, expect, it } from "vitest";
import type { HistoryRecord, PlatformEventRecord } from "@/models";
import { filterActivity, mergeActivity, repairSeverity } from "./activity";

// Événement de test : l'identifiant et l'heure suffisent pour vérifier le tri et les filtres.
function event(
  id: string,
  time: string,
  severity: PlatformEventRecord["severity"],
): PlatformEventRecord {
  return {
    id,
    time: new Date(time),
    source: "sentinel",
    kind: "app_unhealthy",
    severity,
    subject: "shop/api",
    message: `message ${id}`,
  };
}

// Réparation de test : neutre en gravité, avec son heure pour le tri.
function repair(time: string): HistoryRecord {
  return {
    time: new Date(time),
    namespace: "shop",
    name: "api",
    kind: "Deployment",
    action: "restart",
    reason: "crashloop",
    result: "ok",
    dryRun: false,
  };
}

describe("mergeActivity", () => {
  it("merges events and repairs, newest first", () => {
    const entries = mergeActivity(
      [
        event("1", "2026-12-16T10:00:00Z", "critical"),
        event("2", "2026-12-16T10:10:00Z", "warning"),
      ],
      [repair("2026-12-16T10:05:00Z")],
    );

    expect(entries.map((entry) => entry.type)).toEqual([
      "event",
      "repair",
      "event",
    ]);
    expect(entries.map((entry) => entry.time.toISOString())).toEqual([
      "2026-12-16T10:10:00.000Z",
      "2026-12-16T10:05:00.000Z",
      "2026-12-16T10:00:00.000Z",
    ]);
  });

  it("gives a repair the neutral info severity", () => {
    const [entry] = mergeActivity([], [repair("2026-12-16T10:05:00Z")]);

    expect(entry?.severity).toBe("info");
  });
});

describe("filterActivity", () => {
  const entries = mergeActivity(
    [
      event("1", "2026-12-16T10:00:00Z", "critical"),
      event("2", "2026-12-16T10:10:00Z", "warning"),
    ],
    [repair("2026-12-16T10:05:00Z")],
  );

  it("filtre par type", () => {
    expect(
      filterActivity(entries, { type: "event", severity: "all" }).map(
        (entry) => entry.type,
      ),
    ).toEqual(["event", "event"]);
    expect(
      filterActivity(entries, { type: "repair", severity: "all" }).map(
        (entry) => entry.type,
      ),
    ).toEqual(["repair"]);
  });

  it("filters by severity", () => {
    expect(
      filterActivity(entries, { type: "all", severity: "critical" }),
    ).toHaveLength(1);
    expect(
      filterActivity(entries, { type: "all", severity: "warning" }),
    ).toHaveLength(1);
    expect(
      filterActivity(entries, { type: "all", severity: "info" }),
    ).toHaveLength(1);
  });

  it("combines both filters", () => {
    expect(
      filterActivity(entries, { type: "event", severity: "critical" }),
    ).toHaveLength(1);
    expect(
      filterActivity(entries, { type: "repair", severity: "critical" }),
    ).toEqual([]);
  });
});

describe("repairSeverity", () => {
  it("derives the severity from the repair result", () => {
    expect(repairSeverity("ok")).toBe("info");
    expect(repairSeverity("dry-run")).toBe("info");
    expect(repairSeverity("abandoned")).toBe("warning");
    expect(repairSeverity("error: patch refused")).toBe("critical");
  });
});

describe("a finished alert", () => {
  const end: PlatformEventRecord = {
    ...event("2", "2026-12-16T10:10:00Z", "info"),
    kind: "app_recovered",
  };
  const entries = mergeActivity(
    [end, event("1", "2026-12-16T10:00:00Z", "critical")],
    [],
  );

  it("stays in the history but leaves the severity filters", () => {
    expect(
      filterActivity(entries, { type: "all", severity: "all" }),
    ).toHaveLength(2);
    expect(
      filterActivity(entries, { type: "all", severity: "critical" }),
    ).toEqual([]);
  });
});
