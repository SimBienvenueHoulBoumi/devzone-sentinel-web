"use client";

import { Alert } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { formatRelativeTime } from "./format";

// Props de l'alerte de données anciennes : moment de la dernière réception réussie.
export interface StaleAlertProps {
  updatedAt: Date;
}

// Alerte affichée quand une actualisation échoue alors que des données anciennes restent à l'écran.
// Pourquoi l'âge affiché : l'opérateur sait exactement à quel point ce qu'il lit peut être dépassé.
export function StaleAlert({ updatedAt }: StaleAlertProps) {
  // Pourquoi « maintenant » ici : la date relative se recalcule à chaque rendu.
  const { t, locale } = useI18n();
  const now = new Date();
  return (
    <Alert level="warning" title={t("supervision.stale")}>
      {t("supervision.staleText", {
        when: formatRelativeTime(updatedAt, now, locale),
      })}
    </Alert>
  );
}
