import { EmptyState, Panel } from "@/components/ui";
import type { MetricSeries, MetricUnit } from "@/models";
import { formatMetricValue, latestValue, seriesName } from "./metrics-format";

// Nombre d'applications affichées : assez pour repérer le coupable d'une charge, sans transformer la page en tableau.
export const TOP_APPS_LIMIT = 5;

// Props du classement : séries des applications (scope=app) et unité de la métrique.
export interface TopAppsProps {
  series: MetricSeries[];
  unit: MetricUnit;
  limit?: number;
}

// Classement des applications les plus gourmandes, de la dernière valeur la plus haute à la plus basse.
// Pourquoi la dernière valeur : le classement dit « qui consomme maintenant », c'est ce que l'opérateur cherche pendant un incident.
// Pourquoi une liste ordonnée : le rang est lu dans l'ordre par les lecteurs d'écran, sans couleur à interpréter.
export function TopApps({
  series,
  unit,
  limit = TOP_APPS_LIMIT,
}: TopAppsProps) {
  const ranked = series
    .flatMap((item) => {
      const value = latestValue(item);
      return value === null ? [] : [{ name: seriesName(item), value }];
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);

  return (
    <Panel title="Applications les plus gourmandes">
      {ranked.length === 0 ? (
        <EmptyState
          title="Aucune application mesurée"
          description="Les mesures apparaissent dès que metrics-server fournit des données."
        />
      ) : (
        <ol className="flex flex-col divide-y">
          {ranked.map((item) => (
            <li
              key={item.name}
              className="flex items-center justify-between gap-4 py-2 text-sm"
            >
              <span className="truncate font-medium">{item.name}</span>
              <span className="shrink-0 tabular-nums">
                {formatMetricValue(item.value, unit)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
