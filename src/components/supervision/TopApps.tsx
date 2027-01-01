"use client";

import Link from "next/link";
import {
  EmptyState,
  Panel,
  Table,
  type TableColumn,
  LINK_CLASS,
} from "@/components/ui";
import type { MetricSeries, MetricUnit } from "@/models";
import { useI18n } from "@/i18n/provider";
import { formatMetricValue } from "./metrics-format";
import {
  buildTopAppRows,
  topAppDetailPath,
  type TopAppRow,
} from "./resource-rows";

// Nombre d'applications affichées : assez pour repérer le coupable d'une charge, sans transformer la page en tableau.
export const TOP_APPS_LIMIT = 5;

// Props du classement : séries CPU et mémoire des applications (scope=app), unités et nombre de lignes.
export interface TopAppsProps {
  cpuSeries: MetricSeries[];
  memorySeries: MetricSeries[];
  cpuUnit: MetricUnit;
  memoryUnit: MetricUnit;
  limit?: number;
}

// Classement des applications les plus gourmandes, de la dernière valeur CPU la plus haute à la plus basse.
// Pourquoi un tableau : les colonnes CPU et Mémoire se comparent plus facilement qu'une liste de phrases.
// Pourquoi le lien sur le nom : il ouvre le détail de l'application, accessible au clavier.
export function TopApps({
  cpuSeries,
  memorySeries,
  cpuUnit,
  memoryUnit,
  limit = TOP_APPS_LIMIT,
}: TopAppsProps) {
  const { t, locale } = useI18n();
  const rows = buildTopAppRows(cpuSeries, memorySeries).slice(0, limit);

  if (rows.length === 0) {
    return (
      <Panel title={t("topApps.title")}>
        <EmptyState
          title={t("topApps.none")}
          description={t("topApps.noneText")}
        />
      </Panel>
    );
  }

  const columns: TableColumn<TopAppRow>[] = [
    {
      key: "application",
      header: t("topApps.application"),
      cell: (row) => {
        const path = topAppDetailPath(`${row.namespace}/${row.name}`);
        return path ? (
          <Link href={path} className={`truncate ${LINK_CLASS}`}>
            {row.name}
          </Link>
        ) : (
          <span className="truncate font-medium">{row.name}</span>
        );
      },
      sortValue: (row) => row.name,
    },
    {
      key: "namespace",
      header: t("topApps.namespace"),
      cell: (row) => row.namespace,
      sortValue: (row) => row.namespace,
    },
    {
      key: "cpu",
      header: t("topApps.cpu"),
      cell: (row) =>
        row.cpuLast === null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="tabular-nums">
            {formatMetricValue(row.cpuLast, cpuUnit, locale)}
          </span>
        ),
      sortValue: (row) => row.cpuLast ?? -Infinity,
      align: "right",
    },
    {
      key: "memory",
      header: t("topApps.memory"),
      cell: (row) =>
        row.memoryLast === null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="tabular-nums">
            {formatMetricValue(row.memoryLast, memoryUnit, locale)}
          </span>
        ),
      sortValue: (row) => row.memoryLast ?? -Infinity,
      align: "right",
    },
  ];

  return (
    <Panel title={t("topApps.title")}>
      <Table
        caption={t("topApps.caption")}
        columns={columns}
        rows={rows}
        getRowKey={(row) => `${row.namespace}/${row.name}`}
        emptyTitle={t("topApps.none")}
        emptyDescription={t("topApps.noneText")}
      />
    </Panel>
  );
}
