"use client";

import { AccessDenied, Loading } from "@/components/common";
import {
  HistoryTable,
  StaleAlert,
  SupervisionHeader,
} from "@/components/supervision";
import { Alert } from "@/components/ui";
import { useSupervision } from "@/hooks";
import { getHistory } from "@/services/history.service";

// Fonction de chargement stable, hors du composant : le rafraîchissement ne redémarre pas à chaque rendu.
function loadHistory() {
  return getHistory();
}

// Conteneur client de la page Historique : rafraîchissement et assemblage, sans logique métier.
export function HistoryView() {
  const history = useSupervision(loadHistory);

  if (history.forbidden) {
    return <AccessDenied />;
  }

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title="Historique"
        updatedAt={history.updatedAt}
        onRefresh={history.refresh}
      />
      {history.error && history.updatedAt ? (
        <StaleAlert updatedAt={history.updatedAt} />
      ) : null}
      {history.data ? (
        <HistoryTable entries={history.data} />
      ) : history.error ? (
        <Alert level="critical" title="Historique indisponible">
          L&apos;historique ne peut pas être lu pour le moment. Réessayez plus
          tard.
        </Alert>
      ) : (
        <Loading label="Chargement de l'historique" />
      )}
    </section>
  );
}
