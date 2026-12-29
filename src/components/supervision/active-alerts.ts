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

// Identifiants des débuts d'alerte dont la fin est arrivée, pour ne jamais présenter un problème réglé comme en cours.
export function resolvedAlertIds(events: PlatformEventRecord[]): Set<string> {
  const open = new Map<string, string[]>();
  const resolved = new Set<string>();
  for (const event of [...events].sort(byTime)) {
    const pair = PAIRS.find(([start, end]) =>
      [start, end].includes(event.kind),
    );
    if (!pair) {
      continue;
    }
    const key = alertKey(pair[0], event.subject);
    if (event.kind === pair[0]) {
      open.set(key, [...(open.get(key) ?? []), event.id]);
    } else {
      open.get(key)?.forEach((id) => resolved.add(id));
      open.delete(key);
    }
  }
  return resolved;
}

// Alertes ouvertes d'un service : un début sans sa fin. Un événement de cluster ne porte pas sur un service.
export function openAlerts(
  events: PlatformEventRecord[],
): PlatformEventRecord[] {
  return activeAlerts(events, Number.POSITIVE_INFINITY).filter((event) =>
    PAIRS.some(([start]) => start === event.kind),
  );
}

// Problèmes encore présents, pour l'accueil : on lit toutes les fins (souvent « info », donc masquées par un simple
// filtre de gravité), puis on garde le dernier début non résolu de chaque paire. Un cluster n'a pas de fin dédiée :
// son dernier événement fait foi (injoignable, puis de nouveau connecté).
// Les autres événements ponctuels (mémoire épuisée, éviction, réparation échouée) restent dans l'activité. Pourquoi :
// sans fin, ils s'afficheraient encore une fois le problème réglé ; s'il dure, l'alerte du service est ouverte.
export function activeAlerts(
  events: PlatformEventRecord[],
  limit: number,
): PlatformEventRecord[] {
  const active = new Map<string, PlatformEventRecord>();

  for (const event of [...events].sort(byTime)) {
    if (event.kind === "cluster") {
      const key = alertKey(event.kind, event.subject);
      if (event.severity === "info") {
        active.delete(key);
      } else {
        active.set(key, event);
      }
      continue;
    }
    const pair = PAIRS.find(
      ([start, end]) => event.kind === start || event.kind === end,
    );
    if (!pair) {
      continue;
    }
    const [start, end] = pair;
    const key = alertKey(start, event.subject);
    if (event.kind === end) {
      active.delete(key);
    } else {
      active.set(key, event);
    }
  }

  return [...active.values()].sort((a, b) => byTime(b, a)).slice(0, limit);
}
