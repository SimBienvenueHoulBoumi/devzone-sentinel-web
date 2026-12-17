"use client";

import { Button, StatusBadge, Table, type TableColumn } from "@/components/ui";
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
  const columns: TableColumn<Cluster>[] = [
    {
      key: "name",
      header: "Nom",
      cell: (cluster) => (
        <Button
          variant="ghost"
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
      header: "Environnement",
      cell: (cluster) => cluster.environment,
      sortValue: (cluster) => cluster.environment,
    },
    {
      key: "status",
      header: "État",
      cell: (cluster) => {
        const view = clusterStatusView(cluster.status);
        return <StatusBadge level={view.level} label={view.label} />;
      },
      sortValue: (cluster) => clusterStatusView(cluster.status).rank,
    },
    {
      key: "kubeVersion",
      header: "Version Kubernetes",
      cell: (cluster) => cluster.kubeVersion || "Inconnue",
      sortValue: (cluster) => cluster.kubeVersion,
    },
    {
      key: "nodes",
      header: "Nœuds prêts",
      cell: (cluster) => {
        const { ready, total } = countReadyNodes(cluster.nodes);
        return `${ready} / ${total}`;
      },
      sortValue: (cluster) => countReadyNodes(cluster.nodes).ready,
      align: "right",
    },
    {
      key: "lastSeen",
      header: "Dernier contact",
      cell: (cluster) => (
        <time dateTime={cluster.lastSeen ?? undefined}>
          {formatLastSeen(cluster.lastSeen, now)}
        </time>
      ),
      // Pourquoi 0 pour « jamais » : au tri croissant, les clusters sans contact remontent en tête.
      sortValue: (cluster) => parseLastSeen(cluster.lastSeen) ?? 0,
    },
  ];

  return (
    <Table
      caption="Clusters connectés"
      columns={columns}
      rows={clusters}
      getRowKey={(cluster) => cluster.id}
      filterText={(cluster) =>
        `${cluster.name} ${cluster.environment} ${cluster.kubeVersion}`
      }
      loading={loading}
      emptyTitle="Aucun cluster connecté"
      emptyDescription="Connectez un cluster pour voir son état et ses nœuds."
    />
  );
}
