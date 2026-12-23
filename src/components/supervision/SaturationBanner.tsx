"use client";

import { Flashbar } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { PlatformEventRecord } from "@/models";
import { openSaturations } from "./event-format";

// Props du bandeau : les événements récents, dont on déduit les saturations en cours.
export interface SaturationBannerProps {
  events: PlatformEventRecord[];
}

// Bandeau affiché tant qu'un nœud est saturé (début reçu, fin pas encore reçue) ; il disparaît à la fin de la saturation.
// Pourquoi un bandeau et non une couleur de fond : le message et son icône disent quoi et où, même sans couleur.
export function SaturationBanner({ events }: SaturationBannerProps) {
  const { tp, t } = useI18n();
  const subjects = openSaturations(events);
  if (subjects.length === 0) {
    return null;
  }
  return (
    <Flashbar
      items={[
        {
          id: "saturation",
          level: "critical",
          title: tp("saturation.title", subjects.length),
          message: tp("saturation.message", subjects.length, {
            subjects: subjects.join(t("saturation.separator")),
          }),
        },
      ]}
    />
  );
}
