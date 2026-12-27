"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { AccessDenied } from "@/components/common";
import {
  activeAlerts,
  EventFeed,
  HOME_ANOMALY_ROWS,
  MetricBlock,
  PANEL_LINK_CLASS,
  ServiceCriticality,
  StaleAlert,
  appKey,
  formatExactDate,
  formatRelativeTime,
  healthCounts,
  unhealthyApps,
} from "@/components/supervision";
import {
  EmptyState,
  Panel,
  Stat,
  Table,
  type TableColumn,
} from "@/components/ui";
import { useEventStream, useSupervision } from "@/hooks";
import type { Translator } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { SupervisedApp } from "@/models";
import { getApps } from "@/services/apps.service";

// Nombre d'alertes montrées sur l'Accueil : les plus récentes suffisent pour un coup d'œil.
const HOME_ALERT_ROWS = 5;

// Chargement des applications : défini hors du composant, il reste stable d'un rendu à l'autre.
function loadApps() {
  return getApps();
}

// Colonnes du tableau court des applications en anomalie ; « now » sert à la date relative.
function errorColumns(
  now: Date,
  { t, locale }: Translator,
): TableColumn<SupervisedApp>[] {
  return [
    {
      key: "namespace",
      header: t("apps.columns.namespace"),
      cell: (app) => app.namespace,
    },
    {
      key: "name",
      header: t("apps.columns.name"),
      cell: (app) => app.name,
    },
    {
      key: "reason",
      header: t("apps.columns.reason"),
      cell: (app) => app.reason || "—",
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
    },
  ];
}

// Blocs de supervision de l'Accueil : dernières alertes et applications en anomalie.
// Pourquoi un composant client : il porte les rafraîchissements ; il n'est monté que pour un superadmin.
export function HomeSupervision() {
  const i18n = useI18n();
  const { t } = i18n;
  const apps = useSupervision(loadApps);
  const stream = useEventStream();

  if (apps.forbidden || stream.forbidden) {
    return <AccessDenied />;
  }

  const now = new Date();
  const alerts = activeAlerts(stream.events, HOME_ALERT_ROWS);
  const anomaliesState = {
    data: apps.data ? unhealthyApps(apps.data) : null,
    error: apps.error,
  };
  // Compteurs en tête : absents tant que la liste n'est pas lue, l'erreur est déjà dite par le panneau.
  const counts = apps.data ? healthCounts(apps.data) : null;

  return (
    <>
      {counts ? (
        <div className="divide-line border-line grid grid-cols-1 gap-y-4 border-y py-5 sm:grid-cols-2 sm:divide-x sm:[&>*:not(:first-child)]:pl-6">
          <Stat
            label={t("home.health")}
            value={`${counts.healthy}/${counts.total}`}
            srDescription={t("home.healthyApps")}
          />
          <Stat
            label={t("home.errors")}
            value={counts.unhealthy}
            critical={counts.unhealthy > 0}
          />
        </div>
      ) : null}

      <ServiceCriticality events={stream.events} />

      <Panel
        title={t("home.latestAlerts")}
        actions={
          <Link href="/activite" className={PANEL_LINK_CLASS}>
            {t("home.seeAll")}
          </Link>
        }
      >
        <EventFeed
          events={alerts}
          status={stream.status}
          now={now}
          emptyTitle={t("home.noAlert")}
          emptyDescription={t("home.noAlertText")}
        />
      </Panel>

      <Panel
        title={t("home.errors")}
        actions={
          <Link href="/applications" className={PANEL_LINK_CLASS}>
            {t("home.allApps")}
          </Link>
        }
      >
        {apps.error && apps.updatedAt ? (
          <StaleAlert updatedAt={apps.updatedAt} />
        ) : null}
        <MetricBlock state={anomaliesState} label={t("home.errors")}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title={t("home.noError")}
                description={t("home.noErrorText")}
              />
            ) : (
              <Table
                caption={t("home.errors")}
                columns={errorColumns(now, i18n)}
                rows={list.slice(0, HOME_ANOMALY_ROWS)}
                getRowKey={appKey}
              />
            )
          }
        </MetricBlock>
      </Panel>
    </>
  );
}
