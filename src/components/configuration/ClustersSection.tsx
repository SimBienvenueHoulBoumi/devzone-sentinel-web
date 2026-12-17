"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button, Panel } from "@/components/ui";
import type { Cluster } from "@/models";
import { ClusterDetailDrawer } from "./ClusterDetailDrawer";
import { ClustersTable } from "./ClustersTable";

// Props de la section Clusters : liste (null tant qu'elle n'est pas lue), instant de référence et ouverture de la modale.
export interface ClustersSectionProps {
  clusters: Cluster[] | null;
  now: Date;
  onConnect: () => void;
}

// Section « Clusters » de la page Configuration : tableau, détail d'un cluster et bouton de connexion.
// Pourquoi la sélection ici : le détail ne concerne que cette section, et il suit les rafraîchissements par identifiant.
export function ClustersSection({
  clusters,
  now,
  onConnect,
}: ClustersSectionProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = clusters?.find((cluster) => cluster.id === selectedId);

  return (
    <Panel
      title="Clusters"
      actions={
        <Button size="sm" onClick={onConnect}>
          <Plus aria-hidden="true" size={16} />
          Connecter un cluster
        </Button>
      }
    >
      <ClustersTable
        clusters={clusters ?? []}
        now={now}
        loading={clusters === null}
        onSelect={(cluster) => setSelectedId(cluster.id)}
      />
      <ClusterDetailDrawer
        cluster={selected}
        now={now}
        onClose={() => setSelectedId(null)}
      />
    </Panel>
  );
}
