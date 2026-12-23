"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button, Panel } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { Cluster } from "@/models";
import type { ClusterAuditViewProps } from "./ClusterAuditSection";
import type { ClusterBaseViewProps } from "./ClusterBaseSection";
import { ClusterDetailDrawer } from "./ClusterDetailDrawer";
import { ClustersTable } from "./ClustersTable";

// Props of the Clusters section: list (null while loading), reference instant, connect action and optional controlled detail.
export interface ClustersSectionProps {
  clusters: Cluster[] | null;
  now: Date;
  onConnect: () => void;
  selectedClusterId?: string | null;
  onSelectCluster?: (cluster: Cluster) => void;
  onCloseCluster?: () => void;
  audit?: ClusterAuditViewProps;
  base?: ClusterBaseViewProps;
}

// Clusters section of the Configuration page: table, cluster detail drawer and connect action.
// Why selection can be controlled: the container loads the audit for the selected cluster and passes its state down.
export function ClustersSection({
  clusters,
  now,
  onConnect,
  selectedClusterId,
  onSelectCluster,
  onCloseCluster,
  audit,
  base,
}: ClustersSectionProps) {
  const { t } = useI18n();
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    null,
  );
  const selectedId =
    selectedClusterId !== undefined ? selectedClusterId : internalSelectedId;
  const selected = clusters?.find((cluster) => cluster.id === selectedId);
  const selectCluster =
    onSelectCluster ??
    ((cluster: Cluster) => setInternalSelectedId(cluster.id));
  const closeCluster = onCloseCluster ?? (() => setInternalSelectedId(null));

  return (
    <Panel
      title={t("clusters.title")}
      actions={
        <Button size="sm" onClick={onConnect}>
          <Plus aria-hidden="true" size={16} />
          {t("clusters.connect")}
        </Button>
      }
    >
      <ClustersTable
        clusters={clusters ?? []}
        now={now}
        loading={clusters === null}
        onSelect={selectCluster}
      />
      <ClusterDetailDrawer
        cluster={selected}
        now={now}
        onClose={closeCluster}
        audit={audit}
        base={base}
      />
    </Panel>
  );
}
