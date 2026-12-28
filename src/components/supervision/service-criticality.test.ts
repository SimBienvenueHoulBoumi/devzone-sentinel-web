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
  it("keeps the services with an open alert apart from the past incidents", () => {
    const result = serviceCriticality(FEED);
    // En panne de nouveau : alerte ouverte, et son premier incident compté comme passé.
    expect(result.open).toEqual([
      {
        service: "shop/cart",
        open: 1,
        severity: "critical",
        since: FEED[2].time,
        past: 1,
      },
    ]);
    // Rétablis ou ponctuels, du plus récent au plus ancien.
    expect(result.past).toEqual([
      { service: "shop/api", past: 1, last: FEED[5].time },
      { service: "node-1", past: 1, last: FEED[3].time },
    ]);
  });

  it("counts the open alerts, and the past events apart with their period", () => {
    const result = serviceCriticality(FEED);
    expect(result.totals).toEqual({ critical: 1, warning: 0 });
    expect(result.pastEvents).toBe(3);
    expect(result.from).toEqual(FEED[0].time);
  });

  it("does not show a recovered service as open", () => {
    const result = serviceCriticality(FEED.slice(0, 2));
    expect(result.open).toEqual([]);
    expect(result.totals).toEqual({ critical: 0, warning: 0 });
    expect(result.past.map((row) => row.service)).toEqual(["shop/cart"]);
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
      past: [],
      totals: { critical: 0, warning: 0 },
      pastEvents: 0,
      from: null,
    });
  });
});
