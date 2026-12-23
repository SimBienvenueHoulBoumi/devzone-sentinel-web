"use client";

import { StatusBadge } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { SupervisedApp } from "@/models";
import { formatExactDate } from "./format";

// Props des faits d'une application : l'application à décrire.
export interface AppFactsProps {
  app: SupervisedApp;
}

// Faits d'une application : état, type, raison, depuis quand et réparations de la dernière heure.
// Pourquoi un composant partagé : le panneau de détail et la page de détail montrent exactement les mêmes informations.
export function AppFacts({ app }: AppFactsProps) {
  const { t, locale } = useI18n();
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
      <dt className="text-muted">{t("apps.facts.state")}</dt>
      <dd>
        {app.healthy ? (
          <StatusBadge level="ok" />
        ) : (
          <StatusBadge level="critical" label={t("apps.facts.failing")} />
        )}
      </dd>
      <dt className="text-muted">{t("apps.facts.kind")}</dt>
      <dd>{app.kind}</dd>
      <dt className="text-muted">{t("apps.facts.reason")}</dt>
      <dd>{app.reason || t("activity.noReason")}</dd>
      <dt className="text-muted">{t("apps.facts.since")}</dt>
      <dd>{formatExactDate(app.since, locale)}</dd>
      <dt className="text-muted">{t("apps.facts.repairs")}</dt>
      <dd>{app.repairsLastHour}</dd>
    </dl>
  );
}
