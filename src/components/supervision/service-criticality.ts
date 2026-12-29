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
}

export interface Criticality {
  open: OpenService[];
  // Alertes ouvertes par gravité.
  totals: Record<AlertSeverity, number>;
}

// Ce qui est en panne maintenant, par service ; un service est le sujet d'un événement (application
// « namespace/nom » ou nœud). Pourquoi : un service rétabli affiché ici ferait croire à une panne en cours.
export function serviceCriticality(events: PlatformEventRecord[]): Criticality {
  const alerts = openAlerts(events);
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
      });
      continue;
    }
    row.open += 1;
    row.severity = severity === "critical" ? severity : row.severity;
    row.since = alert.time < row.since ? alert.time : row.since;
  }

  return {
    open: [...open.values()].sort(
      (a, b) =>
        Number(b.severity === "critical") - Number(a.severity === "critical") ||
        b.open - a.open ||
        a.service.localeCompare(b.service),
    ),
    totals,
  };
}
