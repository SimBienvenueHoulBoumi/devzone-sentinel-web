import type { StatusLevel } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import type { EventKind, EventSeverity, PlatformEventRecord } from "@/models";

// Libellés français des genres d'événements, affichés à côté du message.
// Pourquoi une table : chaque genre a un seul libellé, et un genre inconnu retombe sur « Information » sans casser l'affichage.
export const KIND_LABELS: Record<EventKind, MessageKey> = {
  saturation_start: "events.kinds.saturation_start",
  saturation_end: "events.kinds.saturation_end",
  app_unhealthy: "events.kinds.app_unhealthy",
  app_recovered: "events.kinds.app_recovered",
  repair: "events.kinds.repair",
  info: "events.kinds.info",
};

// Niveau d'état correspondant à chaque gravité ; la pastille affiche l'icône et le mot de ce niveau.
// Pourquoi ce lien : la gravité de l'API et le niveau du kit ne portent pas les mêmes noms.
export const SEVERITY_LEVEL: Record<EventSeverity, StatusLevel> = {
  info: "info",
  warning: "warning",
  critical: "critical",
};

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
