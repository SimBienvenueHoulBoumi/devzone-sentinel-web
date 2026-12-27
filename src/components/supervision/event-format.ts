import type { StatusLevel } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import type { EventKind, EventSeverity, PlatformEventRecord } from "@/models";

// Libellé de chaque genre d'événement de l'API (docs/api.md de devzone-sentinel), affiché à côté du message.
export const KIND_LABELS: Record<EventKind, MessageKey> = {
  saturation_start: "events.kinds.saturation_start",
  saturation_end: "events.kinds.saturation_end",
  app_unhealthy: "events.kinds.app_unhealthy",
  app_recovered: "events.kinds.app_recovered",
  repair: "events.kinds.repair",
  info: "events.kinds.info",
  deployment: "events.kinds.deployment",
  settings: "events.kinds.settings",
  cluster: "events.kinds.cluster",
  node_pressure_start: "events.kinds.node_pressure_start",
  node_pressure_end: "events.kinds.node_pressure_end",
  oom_kill: "events.kinds.oom_kill",
  eviction: "events.kinds.eviction",
};

// Libellé d'un genre ; un genre qu'une console plus récente émettrait retombe sur « Événement » au lieu de casser
// la page.
export function kindLabel(kind: string): MessageKey {
  return (
    (KIND_LABELS as Partial<Record<string, MessageKey>>)[kind] ??
    "events.kinds.unknown"
  );
}

// Niveau d'état correspondant à chaque gravité ; la pastille affiche l'icône et le mot de ce niveau.
// Pourquoi ce lien : la gravité de l'API et le niveau du kit ne portent pas les mêmes noms.
export const SEVERITY_LEVEL: Record<EventSeverity, StatusLevel> = {
  info: "info",
  warning: "warning",
  critical: "critical",
};

// Niveau d'une gravité ; une gravité inconnue s'affiche comme une information.
export function severityLevel(severity: string): StatusLevel {
  return (
    (SEVERITY_LEVEL as Partial<Record<string, StatusLevel>>)[severity] ?? "info"
  );
}

// Sujets d'une saturation encore ouverte : un début sans fin correspondante pour le même sujet.
// Pourquoi parcourir par identifiant croissant : la dernière occurrence décide de l'état, dans l'ordre réel des événements.
// Pourquoi ignorer les autres genres : seules les saturations concernent le bandeau.
export function openSaturations(events: PlatformEventRecord[]): string[] {
  const ordered = [...events].sort((a, b) => Number(a.id) - Number(b.id));
  const open = new Map<string, boolean>();
  for (const event of ordered) {
    if (event.kind === "saturation_start") {
      open.set(event.subject, true);
    } else if (event.kind === "saturation_end") {
      open.set(event.subject, false);
    }
  }
  return [...open.entries()]
    .filter(([, isOpen]) => isOpen)
    .map(([subject]) => subject);
}
