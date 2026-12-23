"use client";

import { Drawer, EmptyState, StatusBadge } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { Cluster } from "@/models";
import {
  ClusterAuditSection,
  type ClusterAuditViewProps,
} from "./ClusterAuditSection";
import {
  ClusterBaseSection,
  type ClusterBaseViewProps,
} from "./ClusterBaseSection";
import { clusterStatusView, formatLastSeen } from "./cluster-format";

// Props of the detail drawer: the open cluster (undefined when closed), the reference instant, and its audit view.
export interface ClusterDetailDrawerProps {
  cluster: Cluster | undefined;
  now: Date;
  onClose: () => void;
  audit?: ClusterAuditViewProps;
  base?: ClusterBaseViewProps;
}

// Default view when the drawer is rendered without audit state (isolated component tests).
const DEFAULT_AUDIT: ClusterAuditViewProps = {
  audit: { status: "loading" },
  canLaunch: false,
  launching: false,
  waiting: false,
  launchError: null,
  onLaunch: () => undefined,
};

// Default base view when the drawer is rendered without bootstrap state (isolated component tests).
const DEFAULT_BASE: ClusterBaseViewProps = {
  bootstrap: { status: "loading" },
  launching: false,
  waiting: false,
  launchError: null,
  onLaunch: () => undefined,
};

// Panneau de détail d'un cluster : identifiant, faits, puis la liste de ses nœuds.
// Pourquoi un tiroir : le tableau reste visible derrière, on compare plusieurs clusters sans perdre sa place.
export function ClusterDetailDrawer({
  cluster,
  now,
  onClose,
  audit = DEFAULT_AUDIT,
  base = DEFAULT_BASE,
}: ClusterDetailDrawerProps) {
  const { t } = useI18n();
  return (
    <Drawer
      open={cluster !== undefined}
      title={cluster?.name ?? ""}
      onClose={onClose}
    >
      {cluster ? (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
            <dt className="text-muted">{t("clusters.id")}</dt>
            <dd>
              <code className="break-all">{cluster.id}</code>
            </dd>
            <dt className="text-muted">{t("clusters.environment")}</dt>
            <dd>{cluster.environment}</dd>
            <dt className="text-muted">{t("clusters.state")}</dt>
            <dd>
              <StatusBadge
                level={clusterStatusView(cluster.status).level}
                label={t(clusterStatusView(cluster.status).labelKey)}
              />
            </dd>
            <dt className="text-muted">{t("clusters.kubeVersion")}</dt>
            <dd>{cluster.kubeVersion || t("clusters.unknownVersion")}</dd>
            <dt className="text-muted">{t("clusters.lastContact")}</dt>
            <dd>{formatLastSeen(cluster.lastSeen, now, t)}</dd>
          </dl>

          <section className="flex flex-col gap-3">
            <h3 className="text-base font-semibold">{t("clusters.nodes")}</h3>
            {cluster.nodes.length === 0 ? (
              <EmptyState
                title={t("clusters.noNode")}
                description={t("clusters.noNodeText")}
              />
            ) : (
              <ul className="divide-line flex flex-col divide-y text-sm">
                {cluster.nodes.map((node) => (
                  <li
                    key={node.name}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="break-all">{node.name}</span>
                    {node.ready ? (
                      <StatusBadge level="ok" label={t("clusters.ready")} />
                    ) : (
                      <StatusBadge
                        level="critical"
                        label={t("clusters.notReady")}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <ClusterBaseSection cluster={cluster} {...base} />

          <ClusterAuditSection clusterStatus={cluster.status} {...audit} />
        </div>
      ) : null}
    </Drawer>
  );
}
