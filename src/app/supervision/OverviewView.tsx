"use client";

import Link from "next/link";
import { CheckCircle2, Cpu, MemoryStick, Wrench, XCircle } from "lucide-react";
import { AccessDenied } from "@/components/common";
import {
  FigureValue,
  MetricBlock,
  OVERVIEW_ERROR_ROWS,
  OVERVIEW_EVENT_ROWS,
  OVERVIEW_LINK_CLASS,
  OverviewFigure,
  EventFeed,
  ResourceChart,
  ResourceGauge,
  StaleAlert,
  SupervisionHeader,
  appKey,
  buildOverviewAlerts,
  computeAppFigures,
  formatRelativeTime,
  latestDate,
  peakPercent,
  unhealthyApps,
} from "@/components/supervision";
import {
  EmptyState,
  Flashbar,
  Panel,
  Table,
  type TableColumn,
} from "@/components/ui";
import { useEventStream, useMetrics, useSupervision } from "@/hooks";
import type { SupervisedApp } from "@/models";
import { getApps } from "@/services/apps.service";
import { getMetrics } from "@/services/metrics.service";

// Chargements définis hors du composant : stables d'un rendu à l'autre, pour que le rafraîchissement ne redémarre pas.
// Pourquoi un chargement par ressource : une panne de l'un n'empêche pas les autres panneaux de se remplir.
function loadApps() {
  return getApps();
}

// Jauge CPU des nœuds sur la dernière heure, pas de 30 s comme la page Ressources.
function loadCpuGauge() {
  return getMetrics({ metric: "cpu", scope: "node", range: "1h", step: "30s" });
}

// Jauge mémoire des nœuds sur la dernière heure, même fenêtre que la jauge CPU.
function loadMemoryGauge() {
  return getMetrics({
    metric: "memory",
    scope: "node",
    range: "1h",
    step: "30s",
  });
}

// Tendance des nœuds sur 6 h : la fenêtre et le pas reprennent la période « 6 h » de la page Ressources.
// Pourquoi partagée : les deux courbes (CPU et mémoire) doivent être strictement sur la même fenêtre.
const TREND_QUERY = { scope: "node", range: "6h", step: "5m" } as const;

// Lien vers la vue complète des applications, pour le tableau court.
// Pourquoi pas de filtre : la vue Applications ne lit pas encore de paramètre d'URL pour le filtre « en erreur ».
const APPS_VIEW_HREF = "/supervision/applications";

// Colonnes du tableau court des applications en erreur ; « now » sert à la date relative.
// Pourquoi une fabrique : la date relative se recalcule à chaque rendu, comme dans la vue Applications.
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
          title={app.since.toISOString()}
        >
          {formatRelativeTime(app.since, now)}
        </time>
      ),
    },
  ];
}

// Vue d'ensemble du superadmin : chiffres clés, tendance, derniers événements et applications en erreur.
// Pourquoi un conteneur client : il porte les rafraîchissements ; chaque bloc gère son propre échec.
export function OverviewView() {
  const apps = useSupervision(loadApps);
  const cpuGauge = useSupervision(loadCpuGauge);
  const memoryGauge = useSupervision(loadMemoryGauge);
  const cpuTrend = useMetrics({ metric: "cpu", ...TREND_QUERY });
  const memoryTrend = useMetrics({ metric: "memory", ...TREND_QUERY });
  const stream = useEventStream();

  const states = [apps, cpuGauge, memoryGauge, cpuTrend, memoryTrend];
  if (states.some((state) => state.forbidden) || stream.forbidden) {
    return <AccessDenied />;
  }

  // Pourquoi « maintenant » ici : les dates relatives se recalculent à chaque rafraîchissement.
  const now = new Date();
  const figures = apps.data ? computeAppFigures(apps.data) : null;
  const appsState = { data: figures, error: apps.error };
  const unhealthyState = {
    data: apps.data ? unhealthyApps(apps.data) : null,
    error: apps.error,
  };
  const alerts = buildOverviewAlerts(figures?.unhealthy ?? 0, stream.events);

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title="Vue d'ensemble"
        updatedAt={latestDate(states.map((state) => state.updatedAt))}
        onRefresh={() => states.forEach((state) => state.refresh())}
      />
      <Flashbar items={alerts} />
      {apps.error && apps.updatedAt ? (
        <StaleAlert updatedAt={apps.updatedAt} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <OverviewFigure label="Applications saines" icon={CheckCircle2}>
          <MetricBlock state={appsState} label="Applications saines">
            {(data) => (
              <FigureValue
                value={`${data.healthy} / ${data.total}`}
                detail="applications répondent correctement"
              />
            )}
          </MetricBlock>
        </OverviewFigure>
        <OverviewFigure label="Applications en erreur" icon={XCircle}>
          <MetricBlock state={appsState} label="Applications en erreur">
            {(data) => (
              <FigureValue
                value={String(data.unhealthy)}
                detail="application(s) à vérifier"
                link={{
                  href: APPS_VIEW_HREF,
                  label: "Voir les applications",
                }}
              />
            )}
          </MetricBlock>
        </OverviewFigure>
        <OverviewFigure label="Réparations (1 h)" icon={Wrench}>
          <MetricBlock state={appsState} label="Réparations">
            {(data) => (
              <FigureValue
                value={String(data.repairsLastHour)}
                detail="réparations automatiques sur la dernière heure"
              />
            )}
          </MetricBlock>
        </OverviewFigure>
        <OverviewFigure label="Processeur" icon={Cpu}>
          <MetricBlock state={cpuGauge} label="Processeur">
            {(data) => (
              <ResourceGauge
                label="Nœud le plus sollicité"
                percent={peakPercent(data.series)}
              />
            )}
          </MetricBlock>
        </OverviewFigure>
        <OverviewFigure label="Mémoire" icon={MemoryStick}>
          <MetricBlock state={memoryGauge} label="Mémoire">
            {(data) => (
              <ResourceGauge
                label="Nœud le plus sollicité"
                percent={peakPercent(data.series)}
              />
            )}
          </MetricBlock>
        </OverviewFigure>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <MetricBlock state={cpuTrend} label="Courbe CPU">
            {(data) => (
              <ResourceChart
                title="Processeur"
                unit={data.unit}
                series={data.series}
                periodLabel="6 h"
              />
            )}
          </MetricBlock>
          <MetricBlock state={memoryTrend} label="Courbe mémoire">
            {(data) => (
              <ResourceChart
                title="Mémoire"
                unit={data.unit}
                series={data.series}
                periodLabel="6 h"
              />
            )}
          </MetricBlock>
        </div>
        <Panel
          title="Derniers événements"
          actions={
            <Link
              href="/supervision/evenements"
              className={OVERVIEW_LINK_CLASS}
            >
              Tout voir
            </Link>
          }
        >
          <EventFeed
            events={stream.events.slice(0, OVERVIEW_EVENT_ROWS)}
            status={stream.status}
            now={now}
          />
        </Panel>
      </div>

      <Panel
        title="Applications en erreur"
        actions={
          <Link href={APPS_VIEW_HREF} className={OVERVIEW_LINK_CLASS}>
            Voir toutes les applications
          </Link>
        }
      >
        <MetricBlock state={unhealthyState} label="Applications en erreur">
          {(list) =>
            list.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Aucune application en erreur"
                description="Toutes les applications supervisées répondent correctement."
              />
            ) : (
              <Table
                caption="Applications en erreur"
                columns={errorColumns(now)}
                rows={list.slice(0, OVERVIEW_ERROR_ROWS)}
                getRowKey={appKey}
              />
            )
          }
        </MetricBlock>
      </Panel>
    </section>
  );
}
