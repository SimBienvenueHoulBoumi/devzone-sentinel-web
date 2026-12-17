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
    result: "réussi",
    dryRun: false,
  };
}

describe("mergeActivity", () => {
  it("fusionne événements et réparations du plus récent au plus ancien", () => {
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

  it("donne la gravité neutre « info » à une réparation", () => {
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

  it("filtre par gravité", () => {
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

  it("combine les deux filtres", () => {
    expect(
      filterActivity(entries, { type: "event", severity: "critical" }),
    ).toHaveLength(1);
    expect(
      filterActivity(entries, { type: "repair", severity: "critical" }),
    ).toEqual([]);
  });
});

describe("repairSeverity", () => {
  it("déduit la gravité du résultat de la réparation", () => {
    expect(repairSeverity("ok")).toBe("info");
    expect(repairSeverity("dry-run")).toBe("info");
    expect(repairSeverity("abandoned")).toBe("warning");
    expect(repairSeverity("error: patch refusé")).toBe("critical");
  });
});
