import type {
  EventSeverity,
  HistoryRecord,
  PlatformEventRecord,
} from "@/models";
import { resolvedAlertIds } from "./active-alerts";

// Type d'entrée de la chronologie : un événement du flux ou une réparation de l'historique.
export type ActivityType = "event" | "repair";

// Filtres de la chronologie : « all » laisse passer les deux types ou toutes les gravités.
export type ActivityTypeFilter = "all" | ActivityType;
export type ActivitySeverityFilter = "all" | EventSeverity;

// Entrée fusionnée de la chronologie, avec sa date convertie en Date.
// Pourquoi une union discriminée : un événement et une réparation n'ont pas les mêmes champs à afficher.
export type ActivityEntry =
  | {
      key: string;
      type: "event";
      time: Date;
      severity: EventSeverity;
      // Alerte dont la fin est arrivée : elle reste dans l'historique, mais n'est plus un problème.
      resolved: boolean;
      event: PlatformEventRecord;
    }
  | {
      key: string;
      type: "repair";
      time: Date;
      // Gravité déduite du résultat de la réparation (voir repairSeverity).
      severity: EventSeverity;
      repair: HistoryRecord;
    };

// Gravité d'une réparation, tirée de son résultat réel (« ok », « dry-run », « abandoned », « not_repaired: … », « error: … »).
// Pourquoi : une réparation échouée ou abandonnée doit ressortir dans le filtre « Critique » ou « Attention ».
export function repairSeverity(result: string): EventSeverity {
  if (result.startsWith("error") || result.startsWith("not_repaired")) {
    return "critical";
  }
  if (result === "abandoned" || result.startsWith("refused")) return "warning";
  return "info";
}

// Fusionne événements et réparations en une seule chronologie, du plus récent au plus ancien.
// Pourquoi une clé par entrée : les événements ont un identifiant, les réparations non ; la clé rend le tri stable.
export function mergeActivity(
  events: PlatformEventRecord[],
  repairs: HistoryRecord[],
): ActivityEntry[] {
  const resolved = resolvedAlertIds(events);
  const entries: ActivityEntry[] = [
    ...events.map((event): ActivityEntry => ({
      key: `event-${event.id}`,
      type: "event",
      time: event.time,
      severity: event.severity,
      resolved: resolved.has(event.id),
      event,
    })),
    ...repairs.map((repair, index): ActivityEntry => ({
      key: `repair-${repair.time.getTime()}-${repair.namespace}-${repair.name}-${repair.action}-${index}`,
      type: "repair",
      time: repair.time,
      severity: repairSeverity(repair.result),
      repair,
    })),
  ];
  return entries.sort(
    (a, b) => b.time.getTime() - a.time.getTime() || a.key.localeCompare(b.key),
  );
}

// Filtre la chronologie par type et par gravité, sans changer l'ordre reçu.
// Une alerte résolue sort des filtres de gravité : « Critique » ne montre que ce qui l'est encore.
export function filterActivity(
  entries: ActivityEntry[],
  filters: { type: ActivityTypeFilter; severity: ActivitySeverityFilter },
): ActivityEntry[] {
  return entries.filter(
    (entry) =>
      (filters.type === "all" || entry.type === filters.type) &&
      (filters.severity === "all" ||
        (entry.severity === filters.severity &&
          !(entry.type === "event" && entry.resolved))),
  );
}
