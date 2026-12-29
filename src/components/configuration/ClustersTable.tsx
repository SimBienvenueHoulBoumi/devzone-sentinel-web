"use client";

import { Button, StatusBadge, Table, type TableColumn } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { Cluster } from "@/models";
import {
  clusterStatusView,
  countReadyNodes,
  formatLastSeen,
  parseLastSeen,
} from "./cluster-format";

// Props du tableau des clusters : lignes, instant de référence pour les durées, chargement et clic sur un nom.
export interface ClustersTableProps {
  clusters: Cluster[];
  now: Date;
  loading: boolean;
  onSelect: (cluster: Cluster) => void;
}

// Tableau des clusters : nom, environnement, état, version, nœuds prêts et dernier contact.
// Pourquoi le détail sur le nom (bouton) et non sur la ligne : un clic sur <tr> n'est pas accessible au clavier.
// Pourquoi « now » en props : le calcul de la durée reste pur, et le conteneur décide de l'horloge.
export function ClustersTable({
  clusters,
  now,
  loading,
  onSelect,
}: ClustersTableProps) {
  const { t } = useI18n();
  const columns: TableColumn<Cluster>[] = [
    {
      key: "name",
      header: t("clusters.name"),
      cell: (cluster) => (
        <Button
          variant="ghost"
          className="-ml-3"
          size="sm"
          aria-haspopup="dialog"
          onClick={() => onSelect(cluster)}
        >
          {cluster.name}
        </Button>
      ),
      sortValue: (cluster) => cluster.name,
    },
    {
      key: "environment",
      header: t("clusters.environment"),
      cell: (cluster) => cluster.environment,
      sortValue: (cluster) => cluster.environment,
    },
    {
      key: "status",
      header: t("clusters.state"),
      cell: (cluster) => {
        const view = clusterStatusView(cluster.status);
        return <StatusBadge level={view.level} label={t(view.labelKey)} />;
      },
      sortValue: (cluster) => clusterStatusView(cluster.status).rank,
    },
    {
      key: "kubeVersion",
      header: t("clusters.kubeVersion"),
      cell: (cluster) => cluster.kubeVersion || t("clusters.unknownVersion"),
      sortValue: (cluster) => cluster.kubeVersion,
    },
    {
      key: "nodes",
      header: t("clusters.readyNodes"),
      cell: (cluster) => {
        const { ready, total } = countReadyNodes(cluster.nodes);
        return t("clusters.readyCount", { ready, total });
      },
      sortValue: (cluster) => countReadyNodes(cluster.nodes).ready,
      align: "right",
    },
    {
      key: "lastSeen",
      header: t("clusters.lastContact"),
      cell: (cluster) => (
        <time dateTime={cluster.lastSeen ?? undefined}>
          {formatLastSeen(cluster.lastSeen, now, t)}
        </time>
      ),
      // Pourquoi 0 pour « jamais » : au tri croissant, les clusters sans contact remontent en tête.
      sortValue: (cluster) => parseLastSeen(cluster.lastSeen) ?? 0,
    },
  ];

  return (
    <Table
      caption={t("clusters.caption")}
      columns={columns}
      rows={clusters}
      getRowKey={(cluster) => cluster.id}
      filterText={(cluster) =>
        `${cluster.name} ${cluster.environment} ${cluster.kubeVersion}`
      }
      loading={loading}
      emptyTitle={t("clusters.none")}
      emptyDescription={t("clusters.noneText")}
    />
  );
}
