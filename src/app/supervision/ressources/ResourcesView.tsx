"use client";

import { useState, type ReactNode } from "react";
import { AccessDenied, Loading } from "@/components/common";
import {
  ResourceChart,
  ResourceGauge,
  SaturationBanner,
  SupervisionHeader,
  TopApps,
  latestValue,
  seriesName,
} from "@/components/supervision";
import { Alert, Panel, Tabs } from "@/components/ui";
import { useEventStream, useMetrics, type PollingState } from "@/hooks";
import { METRIC_PERIODS, type MetricPeriod, type MetricScope } from "@/models";

// Portées proposées pour les courbes, dans l'ordre d'affichage.
// Pourquoi des libellés humains : « Namespace » et « Application » sont les mots que l'opérateur utilise.
const SCOPE_ITEMS: { id: MetricScope; label: string }[] = [
  { id: "node", label: "Nœuds" },
  { id: "namespace", label: "Namespaces" },
  { id: "app", label: "Applications" },
];

// Pas et fenêtre des jauges : toujours la dernière heure, pour afficher la valeur la plus récente.
// Pourquoi fixes : une jauge ne change pas de sens selon la période choisie pour les courbes.
const GAUGE_RANGE = { range: "1h", step: "30s" } as const;

// Affiche le contenu d'une mesure quand elle est là, un message si elle a échoué, un chargement sinon.
// Pourquoi par bloc : une métrique absente n'empêche pas d'afficher les autres.
function MetricBlock<T>({
  state,
  label,
  children,
}: {
  state: PollingState<T>;
  label: string;
  children: (data: T) => ReactNode;
}) {
  if (state.data !== null) {
    return <>{children(state.data)}</>;
  }
  if (state.error) {
    return (
      <Alert level="critical" title={`${label} : indisponible`}>
        Les mesures ne peuvent pas être lues pour le moment. Réessayez plus
        tard.
      </Alert>
    );
  }
  return <Loading label={`Chargement : ${label}`} />;
}

// Page Ressources côté client : jauges et bandeau en haut, courbes avec période et portée, puis classement.
// Pourquoi ici l'état de période et de portée : ce sont des choix d'affichage ; les données restent dans les hooks.
export function ResourcesView() {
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
  const stream = useEventStream();

  const states = [cpuGauge, memoryGauge, cpuChart, memoryChart, topApps];
  if (states.some((state) => state.forbidden) || stream.forbidden) {
    return <AccessDenied />;
  }

  // Pourquoi une seule action : « Actualiser » relance toutes les mesures affichées, comme au premier chargement.
  const refreshAll = () => states.forEach((state) => state.refresh());

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title="Ressources"
        updatedAt={cpuGauge.updatedAt}
        onRefresh={refreshAll}
      />
      <SaturationBanner events={stream.events} />

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Processeur des nœuds">
          <MetricBlock state={cpuGauge} label="Jauges CPU">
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
        <Panel title="Mémoire des nœuds">
          <MetricBlock state={memoryGauge} label="Jauges mémoire">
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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          label="Période des courbes"
          items={METRIC_PERIODS.map((item) => ({
            id: item.range,
            label: item.label,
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
          label="Portée des courbes"
          items={SCOPE_ITEMS}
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
        <MetricBlock state={cpuChart} label="Courbe CPU">
          {(data) => (
            <ResourceChart
              title="Processeur"
              unit={data.unit}
              series={data.series}
              periodLabel={period.label}
            />
          )}
        </MetricBlock>
        <MetricBlock state={memoryChart} label="Courbe mémoire">
          {(data) => (
            <ResourceChart
              title="Mémoire"
              unit={data.unit}
              series={data.series}
              periodLabel={period.label}
            />
          )}
        </MetricBlock>
      </div>

      <MetricBlock state={topApps} label="Classement des applications">
        {(data) => <TopApps series={data.series} unit={data.unit} />}
      </MetricBlock>
    </section>
  );
}
