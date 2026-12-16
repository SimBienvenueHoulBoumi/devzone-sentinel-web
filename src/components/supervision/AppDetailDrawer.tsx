"use client";

import { Drawer, EmptyState, StatusBadge } from "@/components/ui";
import type { HistoryRecord, SupervisedApp } from "@/models";
import { formatExactDate } from "./format";

// Props du panneau de détail : l'application ouverte (absente quand le panneau est fermé) et l'historique récent.
export interface AppDetailDrawerProps {
  app: SupervisedApp | undefined;
  history: HistoryRecord[];
  onClose: () => void;
}

// Panneau de détail d'une application : état, raison, et ses réparations tirées de l'historique.
// Pourquoi un tiroir : on garde la liste visible derrière, l'opérateur compare plusieurs applications sans perdre sa place.
export function AppDetailDrawer({
  app,
  history,
  onClose,
}: AppDetailDrawerProps) {
  // Pourquoi filtrer ici : l'historique est partagé par toutes les applications, seule celle-ci nous intéresse.
  const repairs = app
    ? history.filter(
        (record) =>
          record.namespace === app.namespace && record.name === app.name,
      )
    : [];

  return (
    <Drawer
      open={app !== undefined}
      title={app ? `${app.namespace}/${app.name}` : ""}
      onClose={onClose}
    >
      {app ? (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
            <dt className="text-muted">État</dt>
            <dd>
              {app.healthy ? (
                <StatusBadge level="ok" />
              ) : (
                <StatusBadge level="critical" label="En erreur" />
              )}
            </dd>
            <dt className="text-muted">Type</dt>
            <dd>{app.kind}</dd>
            <dt className="text-muted">Raison</dt>
            <dd>{app.reason || "Aucune raison renseignée"}</dd>
            <dt className="text-muted">Depuis</dt>
            <dd>{formatExactDate(app.since)}</dd>
            <dt className="text-muted">Réparations (1 h)</dt>
            <dd>{app.repairsLastHour}</dd>
          </dl>

          <section className="flex flex-col gap-3">
            <h3 className="text-base font-semibold">Réparations récentes</h3>
            {repairs.length === 0 ? (
              <EmptyState
                title="Aucune réparation récente"
                description="Seules les dernières entrées de l'historique sont consultées."
              />
            ) : (
              <ul className="divide-line flex flex-col divide-y text-sm">
                {repairs.map((record, index) => (
                  <li
                    key={`${record.time.getTime()}-${index}`}
                    className="flex flex-col gap-1 py-3"
                  >
                    <time dateTime={record.time.toISOString()}>
                      {formatExactDate(record.time)}
                    </time>
                    <span>
                      {record.action}
                      {record.dryRun ? " (essai)" : ""} : {record.result}
                    </span>
                    <span className="text-muted">
                      {record.reason || "Aucune raison renseignée"}
                    </span>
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
