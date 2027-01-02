"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  AppShell,
  ClusterSelect,
  getBreadcrumbs,
  type NavRights,
} from "@/components/layout";
import { UpdateNotice } from "@/components/layout/UpdateNotice";
import { Alert } from "@/components/ui";
import {
  chooseCluster,
  ClusterScopeProvider,
  useChosenClusterId,
  usePolling,
  useUpdateNotice,
} from "@/hooks";
import { useI18n, useVisiblePathname } from "@/i18n/provider";
import type { PlatformStatus } from "@/models";
import {
  computePlatformStatus,
  UNKNOWN_PLATFORM_STATUS,
} from "@/models/platform-level";
import { getApps } from "@/services/apps.service";
import { chosenCluster, ownCluster } from "@/services/chosen-cluster";
import { getClusters } from "@/services/clusters.service";
import { ApiError } from "@/services/http";

// Props du conteneur de console : droits et état global lus côté serveur, puis les pages enfants.
export interface ConsoleFrameProps {
  access: NavRights;
  platformStatus: PlatformStatus;
  // Cluster choisi, lu par le serveur : la première page est déjà la sienne.
  chosenId?: string;
  children: ReactNode;
}

// Conteneur client de la console : il porte l'état d'interface (tiroir mobile, recherche)
// et le transmet à la coque, qui reste sans état.
// Pourquoi ici et pas dans la coque : les hooks et le routeur ne peuvent être appelés que depuis un composant client.
export function ConsoleFrame({
  access,
  platformStatus,
  chosenId: initialId = "",
  children,
}: ConsoleFrameProps) {
  const { t } = useI18n();
  const pathname = useVisiblePathname();
  const query = useSearchParams().get("q") ?? "";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Avertissement réservé aux administrateurs ; inutile sur la page Configuration, qui montre déjà les versions.
  const updateAvailable = useUpdateNotice(access.canSupervise);
  const onConfiguration = pathname === CONFIGURATION_PATH;
  const router = useRouter();
  const { data } = usePolling(loadClusters, {
    intervalMs: CLUSTERS_INTERVAL_MS,
    enabled: access.canSupervise,
  });
  const clusters = data ?? [];
  const chosenId = useChosenClusterId(initialId);
  const { cluster, own, lost } = chosenCluster(clusters, chosenId);
  const host = ownCluster(clusters);
  // Cluster lu par les pages. Avant la liste, le choix fait foi ; ensuite, un choix perdu revient à la console.
  const scopeId = !access.canSupervise
    ? ""
    : data
      ? cluster && !own
        ? cluster.id
        : ""
      : chosenId;
  const name = cluster?.name ?? "";
  const remote = usePolling(() => getApps(undefined, scopeId), {
    intervalMs: CLUSTERS_INTERVAL_MS,
    key: scopeId,
    enabled: scopeId !== "",
  });
  // L'état préparé par le serveur est celui du cluster de la console.
  const platform = !scopeId
    ? platformStatus
    : remote.data && !remote.error
      ? computePlatformStatus(remote.data)
      : UNKNOWN_PLATFORM_STATUS;
  const tooOld =
    remote.error instanceof ApiError && remote.error.code === "agent_too_old";

  return (
    <AppShell
      platform={platform}
      rights={access}
      currentPath={pathname}
      defaultQuery={query}
      mobileNavOpen={mobileNavOpen}
      onMobileNavChange={setMobileNavOpen}
      breadcrumbs={getBreadcrumbs(pathname, t)}
      clusterChoice={
        cluster
          ? (onPaper) => (
              <ClusterSelect
                clusters={clusters}
                chosenId={cluster.id}
                onChoose={(id) => chooseCluster(id === host?.id ? "" : id)}
                onConnect={() => router.push(CONNECT_HREF)}
                onPaper={onPaper}
              />
            )
          : undefined
      }
      notice={
        <div className="flex flex-col gap-4 empty:hidden">
          {updateAvailable && !onConfiguration ? (
            <UpdateNotice href={CONFIGURATION_UPDATES_HREF} />
          ) : null}
          {lost && cluster ? (
            <Alert level="warning" title={t("clusterChoice.lostTitle")}>
              {t("clusterChoice.lostText", { name: cluster.name })}
            </Alert>
          ) : null}
          {remote.error && cluster && followsChoice(pathname) ? (
            <Alert
              level="warning"
              title={t(
                tooOld ? "clusterChoice.oldTitle" : "clusterChoice.silentTitle",
                { name },
              )}
            >
              {t(tooOld ? "clusterChoice.oldText" : "clusterChoice.silentText")}
            </Alert>
          ) : null}
        </div>
      }
    >
      <ClusterScopeProvider id={scopeId} name={name}>
        {children}
      </ClusterScopeProvider>
    </AppShell>
  );
}

// Page Configuration et ancre de sa section des mises à jour.
const CONFIGURATION_PATH = "/configuration";
// Ouvre la connexion d'un cluster dans la Configuration.
const CONNECT_HREF = `${CONFIGURATION_PATH}?connect=1`;
// Le choix ne change que de la main de l'utilisateur ; la liste sert à montrer un cluster qui part ou qui arrive.
const CLUSTERS_INTERVAL_MS = 30_000;

// Lecture stable d'un rendu à l'autre, comme sur la page Services.
function loadClusters() {
  return getClusters();
}

// Pages qui montrent l'état du cluster choisi ; les autres ont leurs propres messages, ou ne dépendent d'aucun cluster.
function followsChoice(pathname: string): boolean {
  return !["/services", CONFIGURATION_PATH, "/membres", "/kit"].includes(
    pathname,
  );
}

const CONFIGURATION_UPDATES_HREF = `${CONFIGURATION_PATH}#updates`;

// Repli de la coque pendant la lecture des droits : même mise en page, sans aucune donnée ni hook de route.
// Pourquoi un composant dédié : la coque réelle lit l'URL (useSearchParams), ce qui n'est pas permis dans le repli de Suspense.
export function ConsoleFallback({ children }: { children: ReactNode }) {
  return (
    <AppShell
      platform={{ level: "unknown", unhealthyCount: 0, total: 0 }}
      rights={{ canPortal: false, canSupervise: false }}
      currentPath=""
      defaultQuery=""
      mobileNavOpen={false}
      onMobileNavChange={() => undefined}
      breadcrumbs={[]}
    >
      {children}
    </AppShell>
  );
}
