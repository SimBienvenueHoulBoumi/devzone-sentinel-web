import type { EventSeverity, PlatformEventRecord } from "@/models";
import { openAlerts } from "./active-alerts";

// Nombre de services montrés par tableau : les plus urgents suffisent pour un coup d'œil, le détail est dans l'Activité.
export const CRITICALITY_ROWS = 8;

// Gravités qui demandent quelque chose, de la plus grave à la moins grave ; « info » n'y figure pas.
export const ALERT_SEVERITIES = ["critical", "warning"] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

function isAlert(severity: EventSeverity): severity is AlertSeverity {
  return severity !== "info";
}

// Service avec au moins une alerte ouverte.
export interface OpenService {
  service: string;
  open: number;
  // Gravité de la pire alerte ouverte.
  severity: AlertSeverity;
  since: Date;
  past: number;
}

// Service sans alerte ouverte, mais en difficulté plus tôt dans la période.
export interface PastService {
  service: string;
  past: number;
  last: Date;
}

export interface Criticality {
  open: OpenService[];
  past: PastService[];
  // Alertes ouvertes par gravité, et événements passés comptés à part.
  totals: Record<AlertSeverity, number>;
  pastEvents: number;
  // Plus ancien événement connu : début de la période couverte ; null sans événement.
  from: Date | null;
}

// Sépare ce qui est en panne maintenant de ce qui l'a été : un service est le sujet d'un événement (application
// « namespace/nom » ou nœud). Pourquoi : un service rétabli affiché en rouge fait croire à une panne en cours.
export function serviceCriticality(events: PlatformEventRecord[]): Criticality {
  const alerts = openAlerts(events);
  const openIds = new Set(alerts.map((alert) => alert.id));
  const open = new Map<string, OpenService>();
  const totals: Criticality["totals"] = { critical: 0, warning: 0 };
  for (const alert of alerts) {
    const severity = isAlert(alert.severity) ? alert.severity : "warning";
    totals[severity] += 1;
    const row = open.get(alert.subject);
    if (!row) {
      open.set(alert.subject, {
        service: alert.subject,
        open: 1,
        severity,
        since: alert.time,
        past: 0,
      });
      continue;
    }
    row.open += 1;
    row.severity = severity === "critical" ? severity : row.severity;
    row.since = alert.time < row.since ? alert.time : row.since;
  }

  const past = new Map<string, PastService>();
  let pastEvents = 0;
  for (const event of events) {
    if (!isAlert(event.severity) || openIds.has(event.id)) {
      continue;
    }
    pastEvents += 1;
    const current = open.get(event.subject);
    if (current) {
      current.past += 1;
      continue;
    }
    const row = past.get(event.subject);
    past.set(event.subject, {
      service: event.subject,
      past: (row?.past ?? 0) + 1,
      last: row && row.last > event.time ? row.last : event.time,
    });
  }

  return {
    open: [...open.values()].sort(
      (a, b) =>
        Number(b.severity === "critical") - Number(a.severity === "critical") ||
        b.open - a.open ||
        a.service.localeCompare(b.service),
    ),
    past: [...past.values()].sort(
      (a, b) =>
        b.last.getTime() - a.last.getTime() ||
        a.service.localeCompare(b.service),
    ),
    totals,
    pastEvents,
    from:
      events.length > 0
        ? new Date(Math.min(...events.map((event) => event.time.getTime())))
        : null,
  };
}
