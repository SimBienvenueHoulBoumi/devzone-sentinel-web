"use client";

import { useState } from "react";
import { Button, StatusBadge, Table, type TableColumn } from "@/components/ui";
import type { AppPart, HistoryRecord, SupervisedApp } from "@/models";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import { AppDetailDrawer } from "./AppDetailDrawer";
import { formatExactDate, formatRelativeTime } from "./format";

// Props du tableau des applications : état de chaque application et historique pour le détail.
export interface AppsTableProps {
  apps: SupervisedApp[];
  history: HistoryRecord[];
}

const PART_LABELS: Record<AppPart, MessageKey> = {
  application: "apps.part.application",
  service: "apps.part.service",
  platform: "apps.part.platform",
};

// Clé d'une application : namespace et nom identifient une ressource de façon unique dans le cluster.
// Pourquoi « / » : c'est la notation usuelle namespace/nom de Kubernetes, qui ne peut pas apparaître dans un nom DNS.
export function appKey(app: Pick<SupervisedApp, "namespace" | "name">): string {
  return `${app.namespace}/${app.name}`;
}

// Tableau des applications : état, depuis quand, réparations ; un clic sur le nom ouvre le détail.
// Pourquoi le détail sur le nom (bouton) et non sur la ligne : un clic sur <tr> n'est pas accessible au clavier.
// Pourquoi la sélection par clé : le détail suit les rafraîchissements au lieu de garder une copie figée.
export function AppsTable({ apps, history }: AppsTableProps) {
  const { t, locale } = useI18n();
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [withPlatform, setWithPlatform] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Pourquoi « maintenant » ici : la date relative se recalcule à chaque rendu, donc à chaque rafraîchissement.
  const now = new Date();
  // Pourquoi une pièce de la plateforme en erreur reste visible : ses pannes touchent les applications.
  const visible = apps.filter(
    (app) =>
      !app.healthy ||
      (!onlyErrors && (withPlatform || app.part !== "platform")),
  );
  const selected = apps.find((app) => appKey(app) === selectedKey);

  const columns: TableColumn<SupervisedApp>[] = [
    {
      key: "namespace",
      header: t("apps.columns.namespace"),
      cell: (app) => app.namespace,
      sortValue: (app) => app.namespace,
    },
    {
      key: "name",
      header: t("apps.columns.name"),
      cell: (app) => (
        <Button
          variant="ghost"
          className="-ml-3"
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
      key: "part",
      header: t("apps.columns.part"),
      cell: (app) => t(PART_LABELS[app.part ?? "application"]),
      sortValue: (app) => t(PART_LABELS[app.part ?? "application"]),
    },
    {
      key: "kind",
      header: t("apps.columns.kind"),
      cell: (app) => app.kind,
      sortValue: (app) => app.kind,
    },
    {
      key: "state",
      header: t("apps.columns.status"),
      cell: (app) =>
        app.healthy ? (
          <StatusBadge level="ok" />
        ) : (
          <StatusBadge level="critical" label={t("apps.facts.failing")} />
        ),
      // Pourquoi 0 avant 1 : au tri croissant, les applications en erreur remontent en tête.
      sortValue: (app) => (app.healthy ? 1 : 0),
    },
    {
      key: "since",
      header: t("apps.columns.since"),
      cell: (app) => (
        <time
          dateTime={app.since.toISOString()}
          title={formatExactDate(app.since, locale)}
        >
          {formatRelativeTime(app.since, now, locale)}
        </time>
      ),
      sortValue: (app) => app.since.getTime(),
    },
    {
      key: "repairs",
      header: t("apps.columns.repairsHour"),
      cell: (app) => app.repairsLastHour,
      sortValue: (app) => app.repairsLastHour,
      align: "right",
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={onlyErrors ? "primary" : "secondary"}
          size="sm"
          aria-pressed={onlyErrors}
          onClick={() => setOnlyErrors((current) => !current)}
        >
          {t("apps.onlyErrors")}
        </Button>
        {apps.some((app) => app.part === "platform") ? (
          <Button
            variant={withPlatform ? "primary" : "secondary"}
            size="sm"
            aria-pressed={withPlatform}
            onClick={() => setWithPlatform((current) => !current)}
          >
            {t("apps.withPlatform")}
          </Button>
        ) : null}
      </div>
      <Table
        caption={t("apps.caption")}
        columns={columns}
        rows={visible}
        getRowKey={appKey}
        filterText={(app) => `${app.namespace} ${app.name} ${app.kind}`}
        emptyTitle={t("apps.none")}
        emptyDescription={t("apps.noneText")}
      />
      <AppDetailDrawer
        app={selected}
        history={history}
        onClose={() => setSelectedKey(null)}
      />
    </div>
  );
}
