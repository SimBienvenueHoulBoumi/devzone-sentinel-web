import type { PlatformEventRecord } from "@/models";

// Clé des événements de saturation (début ou fin) reçus : elle change dès qu'un nouveau arrive.
// Pourquoi ces deux genres : ils marquent un changement de charge, mémoire ou disque ; les mesures affichées doivent suivre.
// Pourquoi une clé triée plutôt que « le plus récent » : elle ne dépend pas de l'ordre ni du format des identifiants.
export function saturationKey(events: PlatformEventRecord[]): string {
  return events
    .filter(
      (event) =>
        event.kind === "saturation_start" || event.kind === "saturation_end",
    )
    .map((event) => event.id)
    .sort()
    .join(",");
}
