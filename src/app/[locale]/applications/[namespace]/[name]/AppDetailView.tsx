"use client";

import Link from "next/link";
import { useState } from "react";
import { AccessDenied, Loading } from "@/components/common";
import {
  AppFacts,
  EventFeed,
  HistoryTable,
  MetricBlock,
  ResourceChart,
  StaleAlert,
  SupervisionHeader,
} from "@/components/supervision";
import {
  Alert,
  Breadcrumbs,
  EmptyState,
  Panel,
  StatusBadge,
  Tabs,
} from "@/components/ui";
import { useEventStream, useMetrics, useSupervision } from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import { METRIC_PERIODS, appRef, type MetricPeriod } from "@/models";
import { findApp, getApps } from "@/services/apps.service";
import { filterEventsForApp } from "@/services/events.service";
import { filterHistoryForApp, getHistory } from "@/services/history.service";

// Onglets de la page, dans l'ordre d'affichage.
// Pourquoi un type union : seul un onglet connu peut être actif, et le rendu reste exhaustif.
type AppTabId = "overview" | "resources" | "events" | "repairs";

// Onglets proposés, avec leur libellé en français.
const APP_TABS: { id: AppTabId; labelKey: MessageKey }[] = [
  { id: "overview", labelKey: "appDetail.tabOverview" },
  { id: "resources", labelKey: "appDetail.tabResources" },
  { id: "events", labelKey: "appDetail.tabEvents" },
  { id: "repairs", labelKey: "appDetail.tabRepairs" },
];

// Chargement de la liste des applications : défini hors du composant, il reste stable d'un rendu à l'autre.
// Pourquoi stable : le rafraîchissement ne doit pas redémarrer à chaque rendu.
function loadApps() {
  return getApps();
}

// Chargement de l'historique : défini hors du composant, pour la même raison que loadApps.
function loadHistory() {
  return getHistory();
}

// Props de la vue : l'application désignée par la route (namespace et nom, déjà décodés par Next).
export interface AppDetailViewProps {
  namespace: string;
  name: string;
}

// Vue client du détail d'une application : rafraîchissement, onglets et assemblage des composants.
// Pourquoi ici les données : les hooks sont interdits aux composants ; cette vue ne fait que relier données et affichage.
export function AppDetailView({ namespace, name }: AppDetailViewProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<AppTabId>("overview");
  const [period, setPeriod] = useState<MetricPeriod>(METRIC_PERIODS[0]);
  const target = appRef(namespace, name);

  const apps = useSupervision(loadApps);
  const history = useSupervision(loadHistory);
  const cpu = useMetrics({
    metric: "cpu",
    scope: "app",
    name: target,
    range: period.range,
    step: period.step,
  });
  const memory = useMetrics({
    metric: "memory",
    scope: "app",
    name: target,
    range: period.range,
    step: period.step,
  });
  const stream = useEventStream();

  if (
    apps.forbidden ||
    history.forbidden ||
    cpu.forbidden ||
    memory.forbidden ||
    stream.forbidden
  ) {
    return <AccessDenied />;
  }

  // Pourquoi une seule action : « Actualiser » relance toutes les données affichées, comme au premier chargement.
  const refreshAll = () => {
    [apps, history, cpu, memory].forEach((state) => state.refresh());
  };

  const breadcrumbs = (
    <Breadcrumbs
      items={[
        { label: t("nav.home"), href: "/" },
        { label: t("nav.applications"), href: "/applications" },
        { label: name },
      ]}
    />
  );

  const app = apps.data ? findApp(apps.data, namespace, name) : undefined;

  // Pourquoi ce cas : après le contrôle serveur, l'application a pu disparaître entre-temps.
  if (apps.data && !app) {
    return (
      <section className="flex flex-col gap-6">
        {breadcrumbs}
        <EmptyState
          title={t("appDetail.notFound")}
          description={t("appDetail.notFoundText", { target })}
          action={
            <Link
              href="/applications"
              className="text-signal-strong focus-visible:outline-signal rounded-sm text-sm font-medium underline underline-offset-4 focus-visible:outline-2"
            >
              {t("appDetail.back")}
            </Link>
          }
        />
      </section>
    );
  }

  // Pourquoi un message d'erreur sans données : l'état de l'application est la base de toute la page.
  if (!app) {
    return (
      <section className="flex flex-col gap-6">
        {breadcrumbs}
        {apps.error ? (
          <Alert level="critical" title={t("appDetail.unavailable")}>
            {t("appDetail.unavailableText")}
          </Alert>
        ) : (
          <Loading label={t("appDetail.loading")} />
        )}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      {breadcrumbs}
      <SupervisionHeader
        title={name}
        updatedAt={apps.updatedAt}
        onRefresh={refreshAll}
      />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted">
          {t("appDetail.namespace", { value: app.namespace })}
        </span>
        <span className="text-muted">
          {t("appDetail.kind", { value: app.kind })}
        </span>
        {app.healthy ? (
          <StatusBadge level="ok" />
        ) : (
          <StatusBadge level="critical" label={t("apps.facts.failing")} />
        )}
      </div>
      {apps.error && apps.updatedAt ? (
        <StaleAlert updatedAt={apps.updatedAt} />
      ) : null}

      <Tabs
        label={t("appDetail.tabs")}
        items={APP_TABS.map((item) => ({
          id: item.id,
          label: t(item.labelKey),
        }))}
        activeId={tab}
        onChange={(id) => {
          const next = APP_TABS.find((item) => item.id === id);
          if (next) {
            setTab(next.id);
          }
        }}
      />

      {tab === "overview" ? (
        <Panel title={t("appDetail.state")}>
          <AppFacts app={app} />
        </Panel>
      ) : null}

      {tab === "resources" ? (
        <div className="flex flex-col gap-6">
          <Tabs
            label={t("appDetail.period")}
            items={METRIC_PERIODS.map((item) => ({
              id: item.range,
              label: t(item.labelKey),
            }))}
            activeId={period.range}
            onChange={(id) => {
              const next = METRIC_PERIODS.find((item) => item.range === id);
              if (next) {
                setPeriod(next);
              }
            }}
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <MetricBlock state={cpu} label={t("appDetail.cpuCurve")}>
              {(data) => (
                <ResourceChart
                  title={t("appDetail.cpu")}
                  unit={data.unit}
                  series={data.series}
                  periodLabel={t(period.labelKey)}
                />
              )}
            </MetricBlock>
            <MetricBlock state={memory} label={t("appDetail.memoryCurve")}>
              {(data) => (
                <ResourceChart
                  title={t("appDetail.memory")}
                  unit={data.unit}
                  series={data.series}
                  periodLabel={t(period.labelKey)}
                />
              )}
            </MetricBlock>
          </div>
        </div>
      ) : null}

      {tab === "events" ? (
        <Panel title={t("appDetail.events")}>
          <EventFeed
            events={filterEventsForApp(stream.events, namespace, name)}
            status={stream.status}
            now={new Date()}
          />
        </Panel>
      ) : null}

      {tab === "repairs" ? (
        <div className="flex flex-col gap-3">
          {history.data ? (
            <HistoryTable
              entries={filterHistoryForApp(history.data, namespace, name)}
            />
          ) : history.error ? (
            <Alert level="critical" title={t("appDetail.repairsUnavailable")}>
              {t("appDetail.repairsUnavailableText")}
            </Alert>
          ) : (
            <Loading label={t("appDetail.historyLoading")} />
          )}
        </div>
      ) : null}
    </section>
  );
}
