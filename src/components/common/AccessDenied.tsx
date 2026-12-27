"use client";

import { Alert } from "@/components/ui";
import { useI18n } from "@/i18n/provider";

// Page affichée quand l'API refuse l'accès (403) : message explicite, sans détail technique.
// Pourquoi une alerte d'avertissement : le refus est une situation attendue, pas une panne.
export function AccessDenied() {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-semibold">
        {t("common.accessDenied")}
      </h1>
      <Alert level="warning" title={t("common.insufficientRights")}>
        {t("common.accessDeniedText")}
      </Alert>
    </section>
  );
}
