"use client";

import { AccessDenied, Loading } from "@/components/common";
import {
  AppsTable,
  StaleAlert,
  SupervisionHeader,
} from "@/components/supervision";
import { Alert, Flashbar } from "@/components/ui";
import { useApps, useHistory } from "@/hooks";
import { useI18n } from "@/i18n/provider";

// Conteneur client de la page Applications : il porte le rafraîchissement et assemble les composants.
// Pourquoi l'historique ici : le détail d'une application affiche ses réparations récentes.
// Pourquoi pas de logique métier : tri, filtrage et formats vivent dans les services et les composants.
export function ApplicationsView() {
  const { t, tp } = useI18n();
  const apps = useApps();
  const history = useHistory();

  if (apps.forbidden || history.forbidden) {
    return <AccessDenied />;
  }

  const unhealthyCount = apps.data?.filter((app) => !app.healthy).length ?? 0;

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title={t("nav.applications")}
        updatedAt={apps.updatedAt}
        onRefresh={() => Promise.all([apps.refresh(), history.refresh()])}
      />
      <Flashbar
        items={
          unhealthyCount > 0
            ? [
                {
                  id: "unhealthy",
                  level: "critical",
                  title: t("apps.failingTitle"),
                  message: tp("apps.failingMessage", unhealthyCount),
                },
              ]
            : []
        }
      />
      {apps.error && apps.updatedAt ? (
        <StaleAlert updatedAt={apps.updatedAt} />
      ) : null}
      {apps.data ? (
        <AppsTable apps={apps.data} history={history.data ?? []} />
      ) : apps.error ? (
        <Alert level="critical" title={t("apps.unavailable")}>
          {t("apps.unavailableText")}
        </Alert>
      ) : (
        <Loading label={t("apps.loading")} />
      )}
    </section>
  );
}
