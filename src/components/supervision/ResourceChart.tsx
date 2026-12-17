import { Panel } from "@/components/ui";
import type { MetricSeries, MetricUnit } from "@/models";
import {
  CHART_SIZE,
  buildPolyline,
  computeDomain,
  projectPoint,
} from "./chart-geometry";
import {
  formatChartTime,
  formatMetricValue,
  summarizeSeries,
  type SeriesSummary,
} from "./metrics-format";

// Props de la courbe : titre, unité, séries à tracer et libellé de la période affichée.
export interface ResourceChartProps {
  title: string;
  unit: MetricUnit;
  series: MetricSeries[];
  periodLabel: string;
}

// Couleurs de trait, une par série, prises dans les jetons du thème (listées en entier pour que Tailwind les voie).
// Pourquoi ne pas compter sur la couleur seule : chaque série est aussi nommée dans l'alternative textuelle.
export const STROKE_CLASSES = [
  "stroke-signal-strong",
  "stroke-info",
  "stroke-warning",
  "stroke-critical",
  "stroke-ok",
] as const;

// Courbe en SVG (sans bibliothèque) avec axes gradués et alternative textuelle.
// Pourquoi une alternative textuelle : la courbe seule n'apprend rien à un lecteur d'écran ; la dernière valeur, le minimum et le maximum sont donnés en clair.
// Pourquoi role="img" : le SVG est une image pour l'accessibilité, son contenu détaillé est dans la liste dessous.
export function ResourceChart({
  title,
  unit,
  series,
  periodLabel,
}: ResourceChartProps) {
  const domain = computeDomain(series, unit);
  const summaries = series.flatMap((item): SeriesSummary[] => {
    const summary = summarizeSeries(item, unit);
    return summary ? [summary] : [];
  });

  return (
    <Panel title={title}>
      <div className="flex flex-col gap-4">
        {domain ? (
          <svg
            viewBox={`0 0 ${CHART_SIZE.width} ${CHART_SIZE.height}`}
            role="img"
            aria-label={`${title}, ${periodLabel}`}
            className="h-auto w-full"
          >
            {/* Graduations de l'axe Y : bas, milieu et haut de l'échelle. */}
            {[domain.yMin, (domain.yMin + domain.yMax) / 2, domain.yMax].map(
              (value) => {
                const [, y] = projectPoint(domain.xMin, value, domain);
                return (
                  <g key={value}>
                    <line
                      x1={CHART_SIZE.left}
                      x2={CHART_SIZE.width - CHART_SIZE.right}
                      y1={y}
                      y2={y}
                      className="stroke-line"
                    />
                    <text
                      x={CHART_SIZE.left - 8}
                      y={y}
                      textAnchor="end"
                      dominantBaseline="middle"
                      className="fill-muted text-xs"
                    >
                      {formatMetricValue(value, unit)}
                    </text>
                  </g>
                );
              },
            )}
            {/* Graduations de l'axe X : début et fin de la fenêtre. */}
            {[domain.xMin, domain.xMax].map((value) => {
              const [x] = projectPoint(value, domain.yMin, domain);
              return (
                <text
                  key={value}
                  x={x}
                  y={CHART_SIZE.height - 8}
                  textAnchor={value === domain.xMin ? "start" : "end"}
                  className="fill-muted text-xs"
                >
                  {formatChartTime(value)}
                </text>
              );
            })}
            {series.map((item, index) =>
              item.points.length > 0 ? (
                <polyline
                  key={index}
                  points={buildPolyline(item.points, domain)}
                  fill="none"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  className={STROKE_CLASSES[index % STROKE_CLASSES.length]}
                />
              ) : null,
            )}
          </svg>
        ) : (
          <p className="text-muted text-sm">
            Aucune donnée sur la période ({periodLabel}).
          </p>
        )}
        {summaries.length > 0 ? (
          <ul className="flex flex-wrap gap-4 text-sm">
            {summaries.map((summary, index) => (
              <li key={summary.name} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`border-line rounded-full border px-1.5 ${STROKE_CLASSES[index % STROKE_CLASSES.length]}`}
                />
                <span className="truncate">{summary.name}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Panel>
  );
}
