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
  it("ne montre rien quand une erreur est rétablie", () => {
    const alerts = activeAlerts(
      [
        event(2, "app_recovered", "gitlab/gitlab", "2026-12-16T10:10:00Z"),
        event(1, "app_unhealthy", "gitlab/gitlab", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts).toEqual([]);
  });

  it("remontre l'erreur après un nouvel incident", () => {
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

  it("ne garde que la dernière erreur d'un même sujet", () => {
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

  it("ne montre rien quand une saturation se termine", () => {
    const alerts = activeAlerts(
      [
        event(2, "saturation_end", "node-1", "2026-12-16T10:10:00Z"),
        event(1, "saturation_start", "node-1", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts).toEqual([]);
  });

  it("ne garde que la dernière saturation d'un même nœud", () => {
    const alerts = activeAlerts(
      [
        event(2, "saturation_start", "node-1", "2026-12-16T10:10:00Z"),
        event(1, "saturation_start", "node-1", "2026-12-16T10:00:00Z"),
      ],
      5,
    );

    expect(alerts.map((alert) => alert.id)).toEqual(["2"]);
  });

  it("traite chaque sujet indépendamment", () => {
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

  it("garde les réparations critiques inchangées", () => {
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

  it("respecte la limite en gardant les alertes les plus récentes", () => {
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

  it("décide du rétablissement par l'heure, pas par l'ordre reçu", () => {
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
