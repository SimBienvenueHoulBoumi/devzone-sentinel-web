"use client";

import { useState } from "react";
import { Button, StatusBadge, Table, type TableColumn } from "@/components/ui";
import type { HistoryRecord, SupervisedApp } from "@/models";
import { AppDetailDrawer } from "./AppDetailDrawer";
import { formatExactDate, formatRelativeTime } from "./format";

// Props du tableau des applications : état de chaque application et historique pour le détail.
export interface AppsTableProps {
  apps: SupervisedApp[];
  history: HistoryRecord[];
}

// Clé d'une application : namespace et nom identifient une ressource de façon unique dans le cluster.
// Pourquoi « / » : c'est la notation usuelle namespace/nom de Kubernetes, qui ne peut pas apparaître dans un nom DNS.
export function appKey(app: Pick<SupervisedApp, "namespace" | "name">): string {
  return `${app.namespace}/${app.name}`;
}

// Tableau des applications : état, depuis quand, réparations ; un clic sur le nom ouvre le détail.
// Pourquoi le détail sur le nom (bouton) et non sur la ligne : un clic sur <tr> n'est pas accessible au clavier.
// Pourquoi la sélection par clé : le détail suit les rafraîchissements au lieu de garder une copie figée.
export function AppsTable({ apps, history }: AppsTableProps) {
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Pourquoi « maintenant » ici : la date relative se recalcule à chaque rendu, donc à chaque rafraîchissement.
  const now = new Date();
  const visible = onlyErrors ? apps.filter((app) => !app.healthy) : apps;
  const selected = apps.find((app) => appKey(app) === selectedKey);

  const columns: TableColumn<SupervisedApp>[] = [
    {
      key: "namespace",
      header: "Espace de noms",
      cell: (app) => app.namespace,
      sortValue: (app) => app.namespace,
    },
    {
      key: "name",
      header: "Application",
      cell: (app) => (
        <Button
          variant="ghost"
          size="sm"
          aria-haspopup="dialog"
          onClick={() => setSelectedKey(appKey(app))}
        >
          {app.name}
        </Button>
      ),
      sortValue: (app) => app.name,
    },
    {
      key: "kind",
      header: "Type",
      cell: (app) => app.kind,
      sortValue: (app) => app.kind,
    },
    {
      key: "state",
      header: "État",
      cell: (app) =>
        app.healthy ? (
          <StatusBadge level="ok" />
        ) : (
          <StatusBadge level="critical" label="En erreur" />
        ),
      // Pourquoi 0 avant 1 : au tri croissant, les applications en erreur remontent en tête.
      sortValue: (app) => (app.healthy ? 1 : 0),
    },
    {
      key: "since",
      header: "Depuis",
      cell: (app) => (
        <time
          dateTime={app.since.toISOString()}
          title={formatExactDate(app.since)}
        >
          {formatRelativeTime(app.since, now)}
        </time>
      ),
      sortValue: (app) => app.since.getTime(),
    },
    {
      key: "repairs",
      header: "Réparations (1 h)",
      cell: (app) => app.repairsLastHour,
      sortValue: (app) => app.repairsLastHour,
      align: "right",
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button
          variant={onlyErrors ? "primary" : "secondary"}
          size="sm"
          aria-pressed={onlyErrors}
          onClick={() => setOnlyErrors((current) => !current)}
        >
          En erreur seulement
        </Button>
      </div>
      <Table
        caption="Applications supervisées"
        columns={columns}
        rows={visible}
        getRowKey={appKey}
        filterText={(app) => `${app.namespace} ${app.name} ${app.kind}`}
        emptyTitle="Aucune application supervisée"
        emptyDescription="Les applications apparaissent dès qu'elles sont déclarées sur le cluster."
      />
      <AppDetailDrawer
        app={selected}
        history={history}
        onClose={() => setSelectedKey(null)}
      />
    </div>
  );
}
