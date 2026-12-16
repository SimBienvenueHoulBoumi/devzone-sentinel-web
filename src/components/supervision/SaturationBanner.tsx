import { Flashbar } from "@/components/ui";
import type { PlatformEventRecord } from "@/models";
import { openSaturations } from "./event-format";

// Props du bandeau : les événements récents, dont on déduit les saturations en cours.
export interface SaturationBannerProps {
  events: PlatformEventRecord[];
}

// Bandeau affiché tant qu'un nœud est saturé (début reçu, fin pas encore reçue) ; il disparaît à la fin de la saturation.
// Pourquoi un bandeau et non une couleur de fond : le message et son icône disent quoi et où, même sans couleur.
export function SaturationBanner({ events }: SaturationBannerProps) {
  const subjects = openSaturations(events);
  if (subjects.length === 0) {
    return null;
  }
  const plural = subjects.length > 1;
  return (
    <Flashbar
      items={[
        {
          id: "saturation",
          level: "critical",
          title: plural ? "Nœuds saturés" : "Nœud saturé",
          message: `${subjects.join(", ")} ${plural ? "sont saturés" : "est saturé"}, sans événement de fin reçu.`,
        },
      ]}
    />
  );
}
