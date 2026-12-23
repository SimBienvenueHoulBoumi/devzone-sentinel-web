"use client";

import { Skeleton } from "@/components/ui";
import { useI18n } from "@/i18n/provider";

// Props de l'indicateur de chargement : libellé lu par les lecteurs d'écran.
export interface LoadingProps {
  label?: string;
}

// Indicateur de chargement : libellé annoncé comme état (role="status"), et squelette visuel sans mouvement forcé.
// Pourquoi un squelette : il réserve la place du contenu, ce qui évite le saut de mise en page à l'arrivée des données.
export function Loading({ label }: LoadingProps) {
  const { t } = useI18n();
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{label ?? t("common.loading")}</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
