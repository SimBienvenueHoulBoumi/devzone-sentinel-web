"use client";

import { useEffect } from "react";
import { Loading } from "@/components/common";
import { ClusterBaseSection } from "@/components/configuration";
import { useClusterBootstrap, usePolling } from "@/hooks";
import { useI18n } from "@/i18n/provider";
import { isBaseReady, type Cluster } from "@/models";
import { getClusters } from "@/services/clusters.service";

// Rafraîchissement de l'étape : assez court pour suivre chaque module pendant l'installation.
export const SERVICES_REFRESH_INTERVAL_MS = 3_000;

function loadClusters() {
  return getClusters();
}

// Cluster configuré par l'onboarding : celui qui vient d'être enregistré (par son nom), sinon le premier
// cluster enregistré et connecté (page rechargée en cours de configuration).
export function pickOnboardingCluster(
  clusters: Cluster[],
  name: string | null,
): Cluster | undefined {
  const registered = clusters.filter((cluster) => Boolean(cluster.id));
  return (
    (name ? registered.find((cluster) => cluster.name === name) : undefined) ??
    registered.find((cluster) => cluster.status === "connected")
  );
}

// Props de l'étape : nom du cluster enregistré (s'il est connu), droit d'installer, et ouverture de la console.
export interface OnboardingServicesProps {
  clusterName: string | null;
  canInstall: boolean;
  onReady: () => void;
}

// Étape « Services » de l'onboarding : choix des modules du socle, puis suivi de leur installation.
// Pourquoi avant la console : l'écosystème est configuré en entier avant l'accès au tableau de bord.
export function OnboardingServices({
  clusterName,
  canInstall,
  onReady,
}: OnboardingServicesProps) {
  const { t } = useI18n();
  const clusters = usePolling(loadClusters, {
    intervalMs: SERVICES_REFRESH_INTERVAL_MS,
  });
  const cluster = clusters.data
    ? pickOnboardingCluster(clusters.data, clusterName)
    : undefined;
  const bootstrap = useClusterBootstrap(
    canInstall ? (cluster?.id ?? null) : null,
    0,
    clusters.refresh,
  );
  const ready = isBaseReady(cluster?.base);

  useEffect(() => {
    if (ready) {
      onReady();
    }
  }, [ready, onReady]);

  return (
    <section className="fade-in flex flex-col gap-4">
      <h1 className="font-display text-3xl font-semibold">
        {t("onboarding.servicesTitle")}
      </h1>
      <p className="text-muted">
        {canInstall
          ? t("onboarding.servicesText")
          : t("onboarding.servicesWaiting")}
      </p>
      {ready ? (
        <p role="status" className="font-medium">
          {t("onboarding.servicesReady")}
        </p>
      ) : null}
      {cluster && canInstall ? (
        <ClusterBaseSection
          cluster={cluster}
          bootstrap={bootstrap.bootstrap}
          launching={bootstrap.launching}
          waiting={bootstrap.waiting}
          launchError={bootstrap.launchError}
          onLaunch={bootstrap.launch}
        />
      ) : !cluster ? (
        <Loading label={t("onboarding.servicesLoading")} />
      ) : null}
    </section>
  );
}
