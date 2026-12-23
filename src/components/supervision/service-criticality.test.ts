import { describe, expect, it } from "vitest";
import type { EventKind, EventSeverity, PlatformEventRecord } from "@/models";
import { criticalityByService, severityTotals } from "./service-criticality";

let next = 0;
function event(
  kind: EventKind,
  subject: string,
  severity: EventSeverity,
  minute: number,
): PlatformEventRecord {
  next += 1;
  return {
    id: String(next),
    time: new Date(Date.UTC(2026, 0, 1, 10, minute)),
    source: "sentinel",
    kind,
    severity,
    subject,
    message: "",
  };
}

const FEED = [
  event("app_unhealthy", "shop/cart", "critical", 1),
  event("app_recovered", "shop/cart", "info", 2),
  event("app_unhealthy", "shop/cart", "critical", 3),
  event("saturation_start", "node-1", "warning", 4),
  event("saturation_end", "node-1", "info", 5),
  event("repair", "shop/api", "warning", 6),
  event("info", "shop/web", "info", 7),
];

describe("severityTotals", () => {
  it("counts every event by severity", () => {
    expect(severityTotals(FEED)).toEqual({ critical: 2, warning: 2, info: 3 });
  });
});

describe("criticalityByService", () => {
  it("ranks services by open alerts, then critical, then warning", () => {
    const rows = criticalityByService(FEED);
    expect(rows.map((row) => row.service)).toEqual([
      "shop/cart",
      "shop/api",
      "node-1",
    ]);
    expect(rows[0]).toEqual({
      service: "shop/cart",
      counts: { critical: 2, warning: 0, info: 1 },
      open: 1,
    });
    // Réparation non résolue : alerte ouverte ; saturation terminée : plus d'alerte pour le nœud.
    expect(rows[1].open).toBe(1);
    expect(rows[2].open).toBe(0);
  });

  it("leaves out services with only informational events", () => {
    expect(criticalityByService(FEED).map((row) => row.service)).not.toContain(
      "shop/web",
    );
  });

  it("keeps at most the requested number of services", () => {
    expect(criticalityByService(FEED, 1)).toHaveLength(1);
    expect(criticalityByService([])).toEqual([]);
  });
});
