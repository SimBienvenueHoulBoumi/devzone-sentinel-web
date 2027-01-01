"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AccessDenied } from "@/components/common";
import {
  DeclaredMemory,
  MetricBlock,
  ResourceChart,
  ResourceGauge,
  ResourceValues,
  SaturationBanner,
  SupervisionHeader,
  TopApps,
  buildResourceRows,
  saturationKey,
  latestValue,
  seriesName,
} from "@/components/supervision";
import { Panel, Tabs } from "@/components/ui";
import { useEventStream, useMetrics } from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import { METRIC_PERIODS, type MetricPeriod, type MetricScope } from "@/models";

// Portées proposées pour les courbes, dans l'ordre d'affichage.
// Pourquoi des libellés humains : « Namespace » et « Application » sont les mots que l'opérateur utilise.
const SCOPE_ITEMS: { id: MetricScope; labelKey: MessageKey }[] = [
  { id: "node", labelKey: "resources.scopeNodes" },
  { id: "namespace", labelKey: "resources.scopeNamespaces" },
  { id: "app", labelKey: "resources.scopeApps" },
];

// Pas et fenêtre des jauges : toujours la dernière heure, pour afficher la valeur la plus récente.
// Pourquoi fixes : une jauge ne change pas de sens selon la période choisie pour les courbes.
const GAUGE_RANGE = { range: "1h", step: "30s" } as const;

// Page Ressources côté client : jauges et bandeau en haut, courbes avec période et portée, puis classement.
// Pourquoi ici l'état de période et de portée : ce sont des choix d'affichage ; les données restent dans les hooks.
export function ResourcesView() {
  const { t } = useI18n();
  const [period, setPeriod] = useState<MetricPeriod>(METRIC_PERIODS[0]);
  const [scope, setScope] = useState<MetricScope>("node");

  const cpuGauge = useMetrics({
    metric: "cpu",
    scope: "node",
    ...GAUGE_RANGE,
  });
  const memoryGauge = useMetrics({
    metric: "memory",
    scope: "node",
    ...GAUGE_RANGE,
  });
  const cpuChart = useMetrics({
    metric: "cpu",
    scope,
    range: period.range,
    step: period.step,
  });
  const memoryChart = useMetrics({
    metric: "memory",
    scope,
    range: period.range,
    step: period.step,
  });
  const topApps = useMetrics({
    metric: "cpu",
    scope: "app",
    ...GAUGE_RANGE,
  });
  const topAppsMemory = useMetrics({
    metric: "memory",
    scope: "app",
    ...GAUGE_RANGE,
  });
  // Mémoire utilisée et déclarée par namespace : toujours la dernière heure, comme les jauges.
  const namespaceMemory = useMetrics({
    metric: "memory",
    scope: "namespace",
    ...GAUGE_RANGE,
  });
  const namespaceDeclared = useMetrics({
    metric: "memory_request",
    scope: "namespace",
    ...GAUGE_RANGE,
  });
  const namespaceRecommended = useMetrics({
    metric: "memory_recommended",
    scope: "namespace",
    ...GAUGE_RANGE,
  });
  const stream = useEventStream();

  const states = [
    cpuGauge,
    memoryGauge,
    cpuChart,
    memoryChart,
    topApps,
    topAppsMemory,
    namespaceMemory,
    namespaceDeclared,
    namespaceRecommended,
  ];
  // Rafraîchit tout dès qu'un événement de saturation arrive par le flux, sans attendre les 30 s du rafraîchissement.
  // Pourquoi ignorer la première valeur : elle vient du chargement initial, les mesures sont déjà fraîches.
  // Pourquoi useEffectEvent : l'effet ne dépend que de la clé des saturations, il lit les états à jour.
  const saturation = saturationKey(stream.events);
  const seenSaturation = useRef<string | undefined>(undefined);
  const refreshOnSaturation = useEffectEvent((key: string) => {
    if (
      seenSaturation.current !== undefined &&
      key !== seenSaturation.current
    ) {
      states.forEach((state) => state.refresh());
    }
    seenSaturation.current = key;
  });
  useEffect(() => {
    refreshOnSaturation(saturation);
  }, [saturation]);

  if (states.some((state) => state.forbidden) || stream.forbidden) {
    return <AccessDenied />;
  }

  // Pourquoi une seule action : « Actualiser » relance toutes les mesures affichées, comme au premier chargement.
  const refreshAll = () => Promise.all(states.map((state) => state.refresh()));

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title={t("nav.resources")}
        updatedAt={cpuGauge.updatedAt}
        onRefresh={refreshAll}
      />
      <SaturationBanner events={stream.events} />

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title={t("resources.nodesCpu")}>
          <MetricBlock state={cpuGauge} label={t("resources.cpuGauges")}>
            {(data) => (
              <div className="grid gap-5 sm:grid-cols-2">
                {data.series.map((series) => (
                  <ResourceGauge
                    key={seriesName(series)}
                    label={seriesName(series)}
                    percent={latestValue(series)}
                  />
                ))}
              </div>
            )}
          </MetricBlock>
        </Panel>
        <Panel title={t("resources.nodesMemory")}>
          <MetricBlock state={memoryGauge} label={t("resources.memoryGauges")}>
            {(data) => (
              <div className="grid gap-5 sm:grid-cols-2">
                {data.series.map((series) => (
                  <ResourceGauge
                    key={seriesName(series)}
                    label={seriesName(series)}
                    percent={latestValue(series)}
                  />
                ))}
              </div>
            )}
          </MetricBlock>
        </Panel>
      </div>

      {scope === "node" && (
        <ResourceValues
          rows={buildResourceRows(
            cpuGauge.data?.series ?? [],
            memoryGauge.data?.series ?? [],
          )}
          cpuUnit="percent"
          memoryUnit="bytes"
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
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
        <Tabs
          label={t("resources.scope")}
          items={SCOPE_ITEMS.map((item) => ({
            id: item.id,
            label: t(item.labelKey),
          }))}
          activeId={scope}
          onChange={(id) => {
            const next = SCOPE_ITEMS.find((item) => item.id === id);
            if (next) {
              setScope(next.id);
            }
          }}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <MetricBlock state={cpuChart} label={t("appDetail.cpuCurve")}>
          {(data) => (
            <ResourceChart
              title={t("appDetail.cpu")}
              unit={data.unit}
              series={data.series}
              periodLabel={t(period.labelKey)}
            />
          )}
        </MetricBlock>
        <MetricBlock state={memoryChart} label={t("appDetail.memoryCurve")}>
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

      <MetricBlock state={namespaceMemory} label={t("declaredMemory.caption")}>
        {(data) => (
          <DeclaredMemory
            usedSeries={data.series}
            declaredSeries={namespaceDeclared.data?.series ?? []}
            recommendedSeries={namespaceRecommended.data?.series ?? []}
          />
        )}
      </MetricBlock>

      <MetricBlock state={topApps} label={t("resources.ranking")}>
        {(data) => (
          <TopApps
            cpuSeries={data.series}
            memorySeries={topAppsMemory.data?.series ?? []}
            cpuUnit={data.unit}
            memoryUnit={topAppsMemory.data?.unit ?? "bytes"}
          />
        )}
      </MetricBlock>
    </section>
  );
}
