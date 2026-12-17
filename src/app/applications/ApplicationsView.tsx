"use client";

import { AccessDenied, Loading } from "@/components/common";
import {
  AppsTable,
  StaleAlert,
  SupervisionHeader,
} from "@/components/supervision";
import { Alert, Flashbar } from "@/components/ui";
import { useSupervision } from "@/hooks";
import { getApps } from "@/services/apps.service";
import { getHistory } from "@/services/history.service";

// Chargement des applications : défini hors du composant, il reste stable d'un rendu à l'autre.
// Pourquoi stable : le rafraîchissement ne doit pas redémarrer à chaque rendu.
function loadApps() {
  return getApps();
}

// Chargement de l'historique : défini hors du composant, pour la même raison que loadApps.
function loadHistory() {
  return getHistory();
}

// Conteneur client de la page Applications : il porte le rafraîchissement et assemble les composants.
// Pourquoi l'historique ici : le détail d'une application affiche ses réparations récentes.
// Pourquoi pas de logique métier : tri, filtrage et formats vivent dans les services et les composants.
export function ApplicationsView() {
  const apps = useSupervision(loadApps);
  const history = useSupervision(loadHistory);

  if (apps.forbidden || history.forbidden) {
    return <AccessDenied />;
  }

  const unhealthyCount = apps.data?.filter((app) => !app.healthy).length ?? 0;

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title="Applications"
        updatedAt={apps.updatedAt}
        onRefresh={() => {
          apps.refresh();
          history.refresh();
        }}
      />
      <Flashbar
        items={
          unhealthyCount > 0
            ? [
                {
                  id: "unhealthy",
                  level: "critical",
                  title: "Applications en erreur",
                  message: `${unhealthyCount} application${unhealthyCount > 1 ? "s" : ""} ne répond${unhealthyCount > 1 ? "nt" : ""} pas correctement.`,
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
        <Alert level="critical" title="Applications indisponibles">
          L&apos;état des applications ne peut pas être lu pour le moment.
          Réessayez plus tard.
        </Alert>
      ) : (
        <Loading label="Chargement des applications" />
      )}
    </section>
  );
}
