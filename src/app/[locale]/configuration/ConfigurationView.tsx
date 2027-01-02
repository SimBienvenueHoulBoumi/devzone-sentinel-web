"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ActivitySettingsSection,
  anyBaseRunning,
  ClustersSection,
  UpdatesSection,
} from "@/components/configuration";
import { AccessDenied, Loading } from "@/components/common";
import { SupervisionHeader, StaleAlert } from "@/components/supervision";
import { Alert } from "@/components/ui";
import {
  useClusterAudit,
  useClusterBootstrap,
  usePolling,
  useUpdates,
} from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import { getClusters } from "@/services/clusters.service";
import { ForbiddenError, ValidationError } from "@/services/http";
import {
  getActivityRetention,
  updateActivityRetention,
} from "@/services/settings.service";
import { ConnectClusterModal } from "./ConnectClusterModal";

// Période d'actualisation de la liste des clusters : assez courte pour voir un agent qui se connecte.
export const CLUSTERS_REFRESH_INTERVAL_MS = 10_000;
// Pendant une installation du socle, la liste se rafraîchit plus vite pour suivre les modules en direct.
export const CLUSTERS_BOOTSTRAP_REFRESH_INTERVAL_MS = 3_000;

// Chargement des clusters : défini hors du composant, il reste stable d'un rendu à l'autre.
function loadClusters() {
  return getClusters();
}

// État de lecture du délai de conservation : en cours, lu, refusé (pas superadmin) ou indisponible.
type RetentionState =
  | { status: "loading" }
  | { status: "ok"; days: number }
  | { status: "forbidden" }
  | { status: "error" };

// Lit une fois le délai de conservation de l'activité ; un refus de l'API rend la section en lecture seule.
function useActivityRetention(): RetentionState {
  const [state, setState] = useState<RetentionState>({ status: "loading" });
  useEffect(() => {
    let active = true;
    getActivityRetention()
      .then((days) => active && setState({ status: "ok", days }))
      .catch((error: unknown) => {
        if (active) {
          setState({
            status: error instanceof ForbiddenError ? "forbidden" : "error",
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return state;
}

// Enregistre le délai ; renvoie null en cas de succès, sinon la clé du message traduit qu'affiche la section.
// Pourquoi pas les messages de l'API : ils sont dans sa langue, l'interface reste dans celle de la page.
// Pourquoi ici : les composants n'importent pas les services, la conversion appartient au conteneur.
async function saveActivityRetention(days: number): Promise<MessageKey | null> {
  try {
    await updateActivityRetention(days);
    return null;
  } catch (error) {
    return error instanceof ValidationError
      ? "settings.rejected"
      : "settings.failed";
  }
}

// Conteneur client de la page Configuration : il porte le rafraîchissement et ouvre la modale de connexion.
// Pourquoi pas de logique métier : tri, format et états vivent dans components/configuration.
export function ConfigurationView() {
  const { t } = useI18n();
  const [bootstrapRunning, setBootstrapRunning] = useState(false);
  const clusters = usePolling(loadClusters, {
    intervalMs: bootstrapRunning
      ? CLUSTERS_BOOTSTRAP_REFRESH_INTERVAL_MS
      : CLUSTERS_REFRESH_INTERVAL_MS,
  });
  const running = anyBaseRunning(clusters.data ?? undefined);
  if (running !== bootstrapRunning) {
    setBootstrapRunning(running);
  }
  const router = useRouter();
  // « ?connect=1 » : demande venue du choix du cluster, dans la barre haute.
  const requested = useSearchParams().get("connect") === "1";
  const [opened, setConnecting] = useState(false);
  const connecting = opened || requested;
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(
    null,
  );
  // Revision changes on every open so closing and reopening a cluster always refetches its audit.
  const [selectionRevision, setSelectionRevision] = useState(0);
  const selectedCluster = clusters.data?.find(
    (cluster) => cluster.id === selectedClusterId,
  );
  // Load the audit for the open drawer; polling stops when the drawer closes.
  const audit = useClusterAudit(selectedCluster?.id ?? null, selectionRevision);
  // Load the base catalog for the open drawer; progress itself comes with the cluster list.
  const bootstrap = useClusterBootstrap(
    selectedCluster?.id ?? null,
    selectionRevision,
    clusters.refresh,
  );
  const retention = useActivityRetention();
  const updates = useUpdates();
  // Pourquoi stables : la modale les lit dans un effet, qui ne doit pas se relancer à chaque rendu.
  const openConnect = useCallback(() => setConnecting(true), []);
  const closeConnect = useCallback(() => {
    setConnecting(false);
    if (requested) {
      router.replace("/configuration");
    }
  }, [requested, router]);

  if (clusters.forbidden) {
    return <AccessDenied />;
  }

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title={t("nav.configuration")}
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
          selectedClusterId={selectedCluster?.id ?? null}
          onSelectCluster={(cluster) => {
            setSelectedClusterId(cluster.id);
            setSelectionRevision((revision) => revision + 1);
          }}
          onCloseCluster={() => {
            setSelectedClusterId(null);
            setSelectionRevision((revision) => revision + 1);
          }}
          audit={{
            audit: audit.audit,
            // The Configuration page is already gated on canSupervise (superadmin).
            canLaunch: true,
            launching: audit.launching,
            waiting: audit.waiting,
            launchError: audit.launchError,
            onLaunch: audit.launch,
          }}
          base={{
            bootstrap: bootstrap.bootstrap,
            launching: bootstrap.launching,
            waiting: bootstrap.waiting,
            launchError: bootstrap.launchError,
            onLaunch: bootstrap.launch,
            removing: bootstrap.removing,
            removeError: bootstrap.removeError,
            onRemove: (module: string) => bootstrap.remove(module),
            switching: bootstrap.switching,
            standbyError: bootstrap.standbyError,
            onSetAsleep: bootstrap.setAsleep,
          }}
        />
      ) : clusters.error ? (
        <Alert level="critical" title={t("configuration.unavailable")}>
          {t("configuration.unavailableText")}
        </Alert>
      ) : (
        <Loading label={t("configuration.loading")} />
      )}
      {retention.status === "ok" ? (
        <ActivitySettingsSection
          retentionDays={retention.days}
          canEdit
          onSave={saveActivityRetention}
        />
      ) : retention.status === "forbidden" ? (
        <ActivitySettingsSection
          retentionDays={null}
          canEdit={false}
          onSave={saveActivityRetention}
        />
      ) : retention.status === "error" ? (
        <Alert level="warning" title={t("configuration.retentionUnavailable")}>
          {t("configuration.retentionUnavailableText")}
        </Alert>
      ) : null}
      <UpdatesSection
        status={updates.status}
        unavailable={updates.unavailable}
        applying={updates.applying}
        applyError={updates.applyError}
        onApply={updates.apply}
      />
      {connecting ? (
        <ConnectClusterModal
          onClose={closeConnect}
          onConnected={clusters.refresh}
        />
      ) : null}
    </section>
  );
}
