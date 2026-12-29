import { describe, expect, it } from "vitest";
import type { EventKind, EventSeverity, PlatformEventRecord } from "@/models";
import { activeAlerts, resolvedAlertIds } from "./active-alerts";

// Événement de test : le genre, le sujet, l'heure et la gravité suffisent à caractériser une alerte.
// Les fins de problème sont « info » comme dans le flux réel : c'est justement ce que le filtre seul masquait.
function event(
  id: number,
  kind: EventKind,
  subject: string,
  time: string,
  severity: EventSeverity = kind === "app_recovered" ||
  kind === "saturation_end"
    ? "info"
    : "warning",
): PlatformEventRecord {
  return {
    id: String(id),
    time: new Date(time),
    source: "sentinel",
    kind,
    severity,
    subject,
    message: `${kind} ${subject}`,
  };
}

describe("activeAlerts", () => {
  it("keeps a node pressure open until its end, one alert per condition", () => {
    const open = activeAlerts(
      [
        event(
          3,
          "node_pressure_end",
          "lab-1/n1/DiskPressure",
          "2026-12-16T10:20:00Z",
          "info",
        ),
        event(
          2,
          "node_pressure_start",
          "lab-1/n1/DiskPressure",
          "2026-12-16T10:10:00Z",
        ),
        event(
          1,
          "node_pressure_start",
          "lab-1/n1/MemoryPressure",
          "2026-12-16T10:00:00Z",
        ),
      ],
      5,
    );
    expect(open.map((e) => e.subject)).toEqual(["lab-1/n1/MemoryPressure"]);
  });

  it("shows nothing when an error has recovered", () => {
    const alerts = activeAlerts(
      [
        event(2, "app_recovered", "gitlab/gitlab", "2026-12-16T10:10:00Z"),
        event(1, "app_unhealthy", "gitlab/gitlab", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts).toEqual([]);
  });

  it("shows the error again after a new incident", () => {
    const alerts = activeAlerts(
      [
        event(3, "app_unhealthy", "gitlab/gitlab", "2026-12-16T10:20:00Z"),
        event(2, "app_recovered", "gitlab/gitlab", "2026-12-16T10:10:00Z"),
        event(1, "app_unhealthy", "gitlab/gitlab", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts.map((alert) => alert.id)).toEqual(["3"]);
  });

  it("keeps only the latest error of a subject", () => {
    const alerts = activeAlerts(
      [
        event(
          2,
          "app_unhealthy",
          "gitlab/gitlab",
          "2026-12-16T10:10:00Z",
          "critical",
        ),
        event(1, "app_unhealthy", "gitlab/gitlab", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts.map((alert) => alert.id)).toEqual(["2"]);
    expect(alerts[0]?.severity).toBe("critical");
  });

  it("shows nothing when a saturation ends", () => {
    const alerts = activeAlerts(
      [
        event(2, "saturation_end", "node-1", "2026-12-16T10:10:00Z"),
        event(1, "saturation_start", "node-1", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts).toEqual([]);
  });

  it("keeps only the latest saturation of a node", () => {
    const alerts = activeAlerts(
      [
        event(2, "saturation_start", "node-1", "2026-12-16T10:10:00Z"),
        event(1, "saturation_start", "node-1", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts.map((alert) => alert.id)).toEqual(["2"]);
  });

  it("handles each subject on its own", () => {
    const alerts = activeAlerts(
      [
        event(4, "app_unhealthy", "web/front", "2026-12-16T10:30:00Z"),
        event(3, "app_recovered", "gitlab/gitlab", "2026-12-16T10:20:00Z"),
        event(2, "saturation_start", "node-2", "2026-12-16T10:10:00Z"),
        event(1, "app_unhealthy", "gitlab/gitlab", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts.map((alert) => alert.id)).toEqual(["4", "2"]);
  });

  it("leaves the one-off events to the activity page", () => {
    const alerts = activeAlerts(
      [
        event(4, "repair", "web/front", "2026-12-16T10:30:00Z", "critical"),
        event(
          3,
          "oom_kill",
          "lab-1/nexus/nexus-0",
          "2026-12-16T10:20:00Z",
          "critical",
        ),
        event(2, "eviction", "lab-1/web/front-1", "2026-12-16T10:10:00Z"),
        event(1, "app_unhealthy", "web/front", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts.map((alert) => alert.id)).toEqual(["1"]);
  });

  it("keeps an unreachable cluster until it is connected again", () => {
    const unreachable = event(1, "cluster", "lab-1", "2026-12-16T10:00:00Z");
    const connected = event(
      2,
      "cluster",
      "lab-1",
      "2026-12-16T10:10:00Z",
      "info",
    );

    expect(activeAlerts([unreachable], 5)).toEqual([unreachable]);
    expect(activeAlerts([connected, unreachable], 5)).toEqual([]);
  });

  it("respects the limit by keeping the most recent alerts", () => {
    const alerts = activeAlerts(
      [
        event(3, "app_unhealthy", "app-3", "2026-12-16T10:20:00Z"),
        event(1, "app_unhealthy", "app-1", "2026-12-16T10:00:00Z"),
        event(2, "app_unhealthy", "app-2", "2026-12-16T10:10:00Z"),
      ],
      2,
    );

    expect(alerts.map((alert) => alert.id)).toEqual(["3", "2"]);
  });

  it("decides recovery by time, not by the order received", () => {
    const recovered = event(
      1,
      "app_recovered",
      "gitlab/gitlab",
      "2026-12-16T10:00:00Z",
    );
    const unhealthy = event(
      2,
      "app_unhealthy",
      "gitlab/gitlab",
      "2026-12-16T10:10:00Z",
    );

    expect(
      activeAlerts([recovered, unhealthy], 5).map((alert) => alert.id),
    ).toEqual(["2"]);
    expect(
      activeAlerts([unhealthy, recovered], 5).map((alert) => alert.id),
    ).toEqual(["2"]);
  });
});

describe("resolvedAlertIds", () => {
  it("lists every start whose end arrived, never an alert opened again", () => {
    const resolved = resolvedAlertIds([
      event(5, "app_unhealthy", "shop/api", "2026-12-16T10:04:00Z"),
      event(4, "app_recovered", "shop/api", "2026-12-16T10:03:00Z"),
      event(3, "app_unhealthy", "shop/web", "2026-12-16T10:02:00Z"),
      event(2, "app_unhealthy", "shop/api", "2026-12-16T10:01:00Z"),
      event(1, "app_unhealthy", "shop/api", "2026-12-16T10:00:00Z"),
      event(6, "saturation_end", "shop/web", "2026-12-16T10:05:00Z"),
    ]);
    expect([...resolved].sort()).toEqual(["1", "2"]);
  });
});
