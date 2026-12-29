import { describe, expect, it } from "vitest";
import type { EventKind, EventSeverity, PlatformEventRecord } from "@/models";
import { serviceCriticality } from "./service-criticality";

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

describe("serviceCriticality", () => {
  it("keeps only the services with an open alert", () => {
    const result = serviceCriticality(FEED);
    // En panne de nouveau : une seule alerte ouverte, la dernière.
    expect(result.open).toEqual([
      {
        service: "shop/cart",
        open: 1,
        severity: "critical",
        since: FEED[2].time,
      },
    ]);
  });

  it("counts the open alerts by severity", () => {
    const result = serviceCriticality(FEED);
    expect(result.totals).toEqual({ critical: 1, warning: 0 });
  });

  it("does not show a recovered service as open", () => {
    const result = serviceCriticality(FEED.slice(0, 2));
    expect(result.open).toEqual([]);
    expect(result.totals).toEqual({ critical: 0, warning: 0 });
  });

  it("puts a critical alert before several warnings", () => {
    const result = serviceCriticality([
      event("saturation_start", "node-2", "warning", 1),
      event("node_pressure_start", "node-2", "warning", 2),
      event("app_unhealthy", "shop/cart", "critical", 3),
    ]);
    expect(result.open.map((row) => [row.service, row.open])).toEqual([
      ["shop/cart", 1],
      ["node-2", 2],
    ]);
  });

  it("stays empty without events", () => {
    expect(serviceCriticality([])).toEqual({
      open: [],
      totals: { critical: 0, warning: 0 },
    });
  });
});
