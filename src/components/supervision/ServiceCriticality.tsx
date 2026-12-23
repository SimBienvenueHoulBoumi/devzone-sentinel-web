"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import {
  EmptyState,
  Panel,
  StatusBadge,
  TONE_META,
  Table,
  type TableColumn,
} from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { PlatformEventRecord } from "@/models";
import { appSubjectPath } from "./app-links";
import { SEVERITY_LEVEL } from "./event-format";
import {
  BAR_SEVERITIES,
  SEVERITY_ORDER,
  criticalityByService,
  severityTotals,
  type ServiceCriticalityRow,
} from "./service-criticality";

// Props : événements du flux (fenêtre récente) dont on tire la criticité par service.
export interface ServiceCriticalityProps {
  events: PlatformEventRecord[];
}

// Classes de remplissage des segments, listées en entier pour que Tailwind les voie.
const SEGMENT_CLASS = {
  critical: "bg-critical",
  warning: "bg-warning",
} as const;

// Barre segmentée d'un service : critiques puis avertissements, longueur relative au service le plus chargé.
// Pourquoi aria-hidden : les nombres sont dans les colonnes voisines ; la barre ne fait que les rendre visibles d'un coup d'œil.
function CriticalityBar({
  row,
  max,
  title,
}: {
  row: ServiceCriticalityRow;
  max: number;
  title: string;
}) {
  return (
    <div
      aria-hidden="true"
      title={title}
      className="flex h-3 w-full min-w-24 items-center gap-0.5"
    >
      {BAR_SEVERITIES.map((severity) =>
        row.counts[severity] > 0 ? (
          <span
            key={severity}
            className={`${SEGMENT_CLASS[severity]} h-full rounded-sm`}
            style={{ width: `${(row.counts[severity] / max) * 100}%` }}
          />
        ) : null,
      )}
    </div>
  );
}

// Criticité par service : totaux par gravité (qui servent de légende) et services classés du plus urgent au moins urgent.
// Pourquoi un tableau : chaque nombre reste lisible et triable ; la gravité est dite par une icône et un mot, jamais par la couleur seule.
export function ServiceCriticality({ events }: ServiceCriticalityProps) {
  const { t } = useI18n();
  const totals = severityTotals(events);
  const rows = criticalityByService(events);
  const max = Math.max(
    1,
    ...rows.map((row) => row.counts.critical + row.counts.warning),
  );

  const columns: TableColumn<ServiceCriticalityRow>[] = [
    {
      key: "service",
      header: t("criticality.service"),
      cell: (row) => {
        const path = appSubjectPath(row.service);
        return path ? (
          <Link href={path} className="font-medium">
            {row.service}
          </Link>
        ) : (
          <span className="font-medium">{row.service}</span>
        );
      },
      sortValue: (row) => row.service,
    },
    {
      key: "spread",
      header: t("criticality.spread"),
      cell: (row) => (
        <CriticalityBar
          row={row}
          max={max}
          title={t("criticality.barTitle", {
            critical: row.counts.critical,
            warning: row.counts.warning,
          })}
        />
      ),
    },
    {
      key: "critical",
      header: t("tone.critical"),
      cell: (row) => (
        <span className="tabular-nums">{row.counts.critical}</span>
      ),
      sortValue: (row) => row.counts.critical,
      align: "right",
    },
    {
      key: "warning",
      header: t("tone.warning"),
      cell: (row) => <span className="tabular-nums">{row.counts.warning}</span>,
      sortValue: (row) => row.counts.warning,
      align: "right",
    },
    {
      key: "open",
      header: t("criticality.open"),
      cell: (row) =>
        row.open > 0 ? (
          <StatusBadge
            level="critical"
            label={t("criticality.openCount", { count: row.open })}
          />
        ) : (
          <span className="text-muted">—</span>
        ),
      sortValue: (row) => row.open,
      align: "right",
    },
  ];

  return (
    <Panel title={t("criticality.title")}>
      <ul
        aria-label={t("criticality.totals")}
        className="mb-4 flex flex-wrap gap-x-6 gap-y-2"
      >
        {SEVERITY_ORDER.map((severity) => {
          const meta = TONE_META[SEVERITY_LEVEL[severity]];
          const Icon = meta.icon;
          return (
            <li
              key={severity}
              className="text-graphite flex items-center gap-2 text-sm"
            >
              <Icon aria-hidden="true" size={16} className={meta.iconClass} />
              <span>{t(meta.labelKey)}</span>
              <span className="text-lg font-semibold tabular-nums">
                {totals[severity]}
              </span>
            </li>
          );
        })}
      </ul>
      {rows.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t("criticality.none")}
          description={t("criticality.noneText")}
        />
      ) : (
        <Table
          caption={t("criticality.title")}
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.service}
        />
      )}
    </Panel>
  );
}
