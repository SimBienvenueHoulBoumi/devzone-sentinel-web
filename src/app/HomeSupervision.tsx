"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { AccessDenied } from "@/components/common";
import {
  EventFeed,
  HOME_ANOMALY_ROWS,
  MetricBlock,
  PANEL_LINK_CLASS,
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
import type { SupervisedApp } from "@/models";
import { getApps } from "@/services/apps.service";

// Nombre d'alertes montrées sur l'Accueil : les plus récentes suffisent pour un coup d'œil.
const HOME_ALERT_ROWS = 5;

// Chargement des applications : défini hors du composant, il reste stable d'un rendu à l'autre.
function loadApps() {
  return getApps();
}

// Colonnes du tableau court des applications en anomalie ; « now » sert à la date relative.
function errorColumns(now: Date): TableColumn<SupervisedApp>[] {
  return [
    {
      key: "namespace",
      header: "Espace de noms",
      cell: (app) => app.namespace,
    },
    {
      key: "name",
      header: "Application",
      cell: (app) => app.name,
    },
    {
      key: "reason",
      header: "Raison",
      cell: (app) => app.reason || "—",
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
    },
  ];
}

// Blocs de supervision de l'Accueil : dernières alertes et applications en anomalie.
// Pourquoi un composant client : il porte les rafraîchissements ; il n'est monté que pour un superadmin.
export function HomeSupervision() {
  const apps = useSupervision(loadApps);
  const stream = useEventStream();

  if (apps.forbidden || stream.forbidden) {
    return <AccessDenied />;
  }

  const now = new Date();
  const alerts = stream.events
    .filter((event) => event.severity !== "info")
    .slice(0, HOME_ALERT_ROWS);
  const anomaliesState = {
    data: apps.data ? unhealthyApps(apps.data) : null,
    error: apps.error,
  };
  // Compteurs en tête : absents tant que la liste n'est pas lue, l'erreur est déjà dite par le panneau.
  const counts = apps.data ? healthCounts(apps.data) : null;

  return (
    <>
      {counts ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Stat
            label="Santé"
            value={`${counts.healthy}/${counts.total}`}
            srDescription="applications en bon état"
          />
          <Stat
            label="Erreurs"
            value={counts.unhealthy}
            critical={counts.unhealthy > 0}
          />
        </div>
      ) : null}

      <Panel
        title="Dernières alertes"
        actions={
          <Link href="/activite" className={PANEL_LINK_CLASS}>
            Tout voir
          </Link>
        }
      >
        <EventFeed
          events={alerts}
          status={stream.status}
          now={now}
          emptyTitle="Aucune alerte"
          emptyDescription="Les sondes signalent ici tout problème détecté."
        />
      </Panel>

      <Panel
        title="Erreurs"
        actions={
          <Link href="/applications" className={PANEL_LINK_CLASS}>
            Voir toutes les applications
          </Link>
        }
      >
        {apps.error && apps.updatedAt ? (
          <StaleAlert updatedAt={apps.updatedAt} />
        ) : null}
        <MetricBlock state={anomaliesState} label="Erreurs">
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Aucune erreur"
                description="Toutes les applications supervisées répondent correctement."
              />
            ) : (
              <Table
                caption="Erreurs"
                columns={errorColumns(now)}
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
