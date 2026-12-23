import type { EventSeverity, PlatformEventRecord } from "@/models";
import { activeAlerts } from "./active-alerts";

// Nombre de services montrés : les plus critiques suffisent pour un coup d'œil, le détail est dans l'Activité.
export const CRITICALITY_ROWS = 8;

// Gravités dans l'ordre de lecture, de la plus grave à la moins grave.
export const SEVERITY_ORDER: readonly EventSeverity[] = [
  "critical",
  "warning",
  "info",
];

// Gravités dessinées dans la barre d'un service : « info » n'y figure pas, il ne demande rien.
export const BAR_SEVERITIES = ["critical", "warning"] as const;

// Décompte par gravité.
export type SeverityCounts = Record<EventSeverity, number>;

// Ligne d'un service : son sujet, ses événements par gravité et ses alertes encore ouvertes.
export interface ServiceCriticalityRow {
  service: string;
  counts: SeverityCounts;
  open: number;
}

function emptyCounts(): SeverityCounts {
  return { critical: 0, warning: 0, info: 0 };
}

// Totaux par gravité sur la fenêtre du flux.
export function severityTotals(events: PlatformEventRecord[]): SeverityCounts {
  const totals = emptyCounts();
  for (const event of events) {
    totals[event.severity] += 1;
  }
  return totals;
}

// Criticité par service : un service est le sujet d'un événement (application « namespace/nom » ou nœud).
// Pourquoi ignorer les services sans critique ni avertissement : seuls des « info » ne demandent rien.
// Tri : alertes ouvertes, puis critiques, puis avertissements, puis nom, pour que le plus urgent soit en tête.
export function criticalityByService(
  events: PlatformEventRecord[],
  limit: number = CRITICALITY_ROWS,
): ServiceCriticalityRow[] {
  const rows = new Map<string, ServiceCriticalityRow>();
  for (const event of events) {
    const row = rows.get(event.subject) ?? {
      service: event.subject,
      counts: emptyCounts(),
      open: 0,
    };
    row.counts[event.severity] += 1;
    rows.set(event.subject, row);
  }
  for (const alert of activeAlerts(events, Number.POSITIVE_INFINITY)) {
    const row = rows.get(alert.subject);
    if (row) {
      row.open += 1;
    }
  }
  return [...rows.values()]
    .filter((row) => row.counts.critical + row.counts.warning > 0)
    .sort(
      (a, b) =>
        b.open - a.open ||
        b.counts.critical - a.counts.critical ||
        b.counts.warning - a.counts.warning ||
        a.service.localeCompare(b.service),
    )
    .slice(0, limit);
}
