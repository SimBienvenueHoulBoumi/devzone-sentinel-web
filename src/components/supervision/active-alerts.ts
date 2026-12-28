import type { EventKind, PlatformEventRecord } from "@/models";

// Paires début/fin : une fin plus récente pour le même sujet clôt le début correspondant.
const PAIRS: readonly (readonly [EventKind, EventKind])[] = [
  ["app_unhealthy", "app_recovered"],
  ["saturation_start", "saturation_end"],
  ["node_pressure_start", "node_pressure_end"],
];

// Clé d'une alerte : le genre de début et le sujet, pour ne pas confondre une panne d'application
// et une saturation de nœud qui porteraient le même sujet.
function alertKey(start: EventKind, subject: string): string {
  return `${start}:${subject}`;
}

// Ordre chronologique : le flux arrive du plus récent au plus ancien, mais la résolution dépend de l'heure.
// L'identifiant départage deux événements de la même seconde, comme pour la fusion du flux.
function byTime(a: PlatformEventRecord, b: PlatformEventRecord): number {
  return a.time.getTime() - b.time.getTime() || Number(a.id) - Number(b.id);
}

// Alertes ouvertes au sens strict : un début sans sa fin. Un événement ponctuel (réparation échouée, mémoire
// épuisée) n'a pas de fin : il appartient au passé et n'ouvre jamais d'alerte.
export function openAlerts(
  events: PlatformEventRecord[],
): PlatformEventRecord[] {
  return activeAlerts(events, Number.POSITIVE_INFINITY).filter((event) =>
    PAIRS.some(([start]) => start === event.kind),
  );
}

// Alertes encore ouvertes de l'accueil : on lit toutes les fins (souvent « info », donc masquées
// par un simple filtre de gravité), puis on ne garde que le dernier début non résolu de chaque paire.
// Les autres événements non-info (réparations échouées…) passent tels quels.
export function activeAlerts(
  events: PlatformEventRecord[],
  limit: number,
): PlatformEventRecord[] {
  const active = new Map<string, PlatformEventRecord>();
  const others: PlatformEventRecord[] = [];

  for (const event of [...events].sort(byTime)) {
    const pair = PAIRS.find(
      ([start, end]) => event.kind === start || event.kind === end,
    );
    if (pair) {
      const [start, end] = pair;
      const key = alertKey(start, event.subject);
      if (event.kind === start) {
        active.set(key, event);
      } else if (event.kind === end) {
        active.delete(key);
      }
      continue;
    }
    if (event.severity !== "info") {
      others.push(event);
    }
  }

  return [...active.values(), ...others]
    .sort((a, b) => byTime(b, a))
    .slice(0, limit);
}
