"use client";

import { useCallback, useState } from "react";
import { ClustersSection } from "@/components/configuration";
import { AccessDenied, Loading } from "@/components/common";
import { SupervisionHeader, StaleAlert } from "@/components/supervision";
import { Alert } from "@/components/ui";
import { usePolling } from "@/hooks";
import { getClusters } from "@/services/clusters.service";
import { ConnectClusterModal } from "./ConnectClusterModal";

// Période d'actualisation de la liste des clusters : assez courte pour voir un agent qui se connecte.
export const CLUSTERS_REFRESH_INTERVAL_MS = 10_000;

// Chargement des clusters : défini hors du composant, il reste stable d'un rendu à l'autre.
function loadClusters() {
  return getClusters();
}

// Conteneur client de la page Configuration : il porte le rafraîchissement et ouvre la modale de connexion.
// Pourquoi pas de logique métier : tri, format et états vivent dans components/configuration.
export function ConfigurationView() {
  const clusters = usePolling(loadClusters, {
    intervalMs: CLUSTERS_REFRESH_INTERVAL_MS,
  });
  const [connecting, setConnecting] = useState(false);
  // Pourquoi stables : la modale les lit dans un effet, qui ne doit pas se relancer à chaque rendu.
  const openConnect = useCallback(() => setConnecting(true), []);
  const closeConnect = useCallback(() => setConnecting(false), []);

  if (clusters.forbidden) {
    return <AccessDenied />;
  }

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title="Configuration"
        updatedAt={clusters.updatedAt}
        onRefresh={clusters.refresh}
      />
      {clusters.error && clusters.updatedAt ? (
        <StaleAlert updatedAt={clusters.updatedAt} />
      ) : null}
      {clusters.data ? (
        <ClustersSection
          clusters={clusters.data}
          now={new Date()}
          onConnect={openConnect}
        />
      ) : clusters.error ? (
        <Alert level="critical" title="Clusters indisponibles">
          L&apos;état des clusters ne peut pas être lu pour le moment. Réessayez
          plus tard.
        </Alert>
      ) : (
        <Loading label="Chargement des clusters" />
      )}
      {connecting ? (
        <ConnectClusterModal
          onClose={closeConnect}
          onConnected={clusters.refresh}
        />
      ) : null}
    </section>
  );
}
