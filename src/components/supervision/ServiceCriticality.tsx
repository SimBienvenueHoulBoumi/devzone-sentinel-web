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
  LINK_CLASS,
} from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { PlatformEventRecord } from "@/models";
import { appSubjectPath } from "./app-links";
import { formatExactDate, formatRelativeTime } from "./format";
import {
  ALERT_SEVERITIES,
  CRITICALITY_ROWS,
  serviceCriticality,
  type OpenService,
} from "./service-criticality";

// Props : événements du flux (fenêtre récente) dont on tire la criticité par service.
export interface ServiceCriticalityProps {
  events: PlatformEventRecord[];
}

function ServiceName({ service }: { service: string }) {
  const path = appSubjectPath(service);
  return path ? (
    <Link href={path} className={LINK_CLASS}>
      {service}
    </Link>
  ) : (
    <span className="font-medium">{service}</span>
  );
}

// Criticité par service : les alertes ouvertes seulement ; ce qui est terminé se lit dans la page Activité.
export function ServiceCriticality({ events }: ServiceCriticalityProps) {
  const { t, locale } = useI18n();
  const now = new Date();
  const { open, totals } = serviceCriticality(events);
  const when = (date: Date) => (
    <time dateTime={date.toISOString()} title={formatExactDate(date, locale)}>
      {formatRelativeTime(date, now, locale)}
    </time>
  );

  const openColumns: TableColumn<OpenService>[] = [
    {
      key: "service",
      header: t("criticality.service"),
      cell: (row) => <ServiceName service={row.service} />,
    },
    {
      key: "open",
      header: t("criticality.open"),
      cell: (row) => (
        <StatusBadge
          level={row.severity}
          label={t("criticality.openCount", { count: row.open })}
        />
      ),
    },
    {
      key: "since",
      header: t("criticality.since"),
      cell: (row) => when(row.since),
    },
  ];

  return (
    <Panel title={t("criticality.title")}>
      <ul
        aria-label={t("criticality.totals")}
        className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2"
      >
        {ALERT_SEVERITIES.map((severity) => {
          const meta = TONE_META[severity];
          const Icon = meta.icon;
          return (
            <li
              key={severity}
              className="text-graphite flex items-center gap-2 text-sm"
            >
              <Icon
                aria-hidden="true"
                size={16}
                className={totals[severity] > 0 ? meta.iconClass : "text-muted"}
              />
              <span>{t(meta.labelKey)}</span>
              <span className="text-lg font-semibold tabular-nums">
                {totals[severity]}
              </span>
            </li>
          );
        })}
      </ul>
      {open.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t("criticality.none")}
          description={t("criticality.noneText")}
        />
      ) : (
        <Table
          caption={t("criticality.title")}
          columns={openColumns}
          rows={open}
          pageSize={CRITICALITY_ROWS}
          getRowKey={(row) => row.service}
        />
      )}
    </Panel>
  );
}
