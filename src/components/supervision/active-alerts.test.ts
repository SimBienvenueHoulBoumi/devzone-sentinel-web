import { describe, expect, it } from "vitest";
import type { EventKind, EventSeverity, PlatformEventRecord } from "@/models";
import { activeAlerts } from "./active-alerts";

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

  it("keeps critical repairs unchanged", () => {
    const first = event(
      1,
      "repair",
      "gitlab/gitlab",
      "2026-12-16T10:00:00Z",
      "critical",
    );
    const second = event(
      2,
      "repair",
      "web/front",
      "2026-12-16T10:10:00Z",
      "critical",
    );

    expect(activeAlerts([second, first], 5)).toEqual([second, first]);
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
