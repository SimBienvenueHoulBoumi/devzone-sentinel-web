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
  useChosenClusterId,
  usePolling,
  useUpdateNotice,
} from "@/hooks";
import { useI18n, useVisiblePathname } from "@/i18n/provider";
import type { PlatformStatus } from "@/models";
import { chosenCluster, ownCluster } from "@/services/chosen-cluster";
import { getClusters } from "@/services/clusters.service";

// Props du conteneur de console : droits et état global lus côté serveur, puis les pages enfants.
export interface ConsoleFrameProps {
  access: NavRights;
  platformStatus: PlatformStatus;
  children: ReactNode;
}

// Conteneur client de la console : il porte l'état d'interface (tiroir mobile, recherche)
// et le transmet à la coque, qui reste sans état.
// Pourquoi ici et pas dans la coque : les hooks et le routeur ne peuvent être appelés que depuis un composant client.
export function ConsoleFrame({
  access,
  platformStatus,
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
  const { cluster, own, lost } = chosenCluster(clusters, useChosenClusterId());
  const host = ownCluster(clusters);

  return (
    <AppShell
      platform={platformStatus}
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
                onChoose={chooseCluster}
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
          {/* Ces pages ne lisent que le cluster de la console : elles ne doivent pas passer pour celles d'un autre. */}
          {cluster && !own && !followsChoice(pathname) ? (
            <Alert
              level="info"
              title={
                host
                  ? t("clusterChoice.hostTitle", { name: host.name })
                  : t("clusterChoice.hostTitleUnknown")
              }
            >
              {t("clusterChoice.hostText", { name: cluster.name })}
            </Alert>
          ) : null}
        </div>
      }
    >
      {children}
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

// Pages qui suivent le cluster choisi, ou qui ne dépendent d'aucun (membres, charte).
function followsChoice(pathname: string): boolean {
  return ["/services", CONFIGURATION_PATH, "/membres", "/kit"].includes(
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
