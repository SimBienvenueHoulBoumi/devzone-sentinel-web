"use client";

import { Drawer, EmptyState, StatusBadge } from "@/components/ui";
import type { Cluster } from "@/models";
import { clusterStatusView, formatLastSeen } from "./cluster-format";

// Props du panneau de détail : le cluster ouvert (absent quand le panneau est fermé) et l'instant de référence.
export interface ClusterDetailDrawerProps {
  cluster: Cluster | undefined;
  now: Date;
  onClose: () => void;
}

// Panneau de détail d'un cluster : identifiant, faits, puis la liste de ses nœuds.
// Pourquoi un tiroir : le tableau reste visible derrière, on compare plusieurs clusters sans perdre sa place.
export function ClusterDetailDrawer({
  cluster,
  now,
  onClose,
}: ClusterDetailDrawerProps) {
  return (
    <Drawer
      open={cluster !== undefined}
      title={cluster?.name ?? ""}
      onClose={onClose}
    >
      {cluster ? (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
            <dt className="text-muted">Identifiant</dt>
            <dd>
              <code className="break-all">{cluster.id}</code>
            </dd>
            <dt className="text-muted">Environnement</dt>
            <dd>{cluster.environment}</dd>
            <dt className="text-muted">État</dt>
            <dd>
              <StatusBadge
                level={clusterStatusView(cluster.status).level}
                label={clusterStatusView(cluster.status).label}
              />
            </dd>
            <dt className="text-muted">Version Kubernetes</dt>
            <dd>{cluster.kubeVersion || "Inconnue"}</dd>
            <dt className="text-muted">Dernier contact</dt>
            <dd>{formatLastSeen(cluster.lastSeen, now)}</dd>
          </dl>

          <section className="flex flex-col gap-3">
            <h3 className="text-base font-semibold">Nœuds</h3>
            {cluster.nodes.length === 0 ? (
              <EmptyState
                title="Aucun nœud remonté"
                description="Les nœuds apparaissent dès que l'agent se connecte."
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
                      <StatusBadge level="ok" label="Prêt" />
                    ) : (
                      <StatusBadge level="critical" label="Non prêt" />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </Drawer>
  );
}
