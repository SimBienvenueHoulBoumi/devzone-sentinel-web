"use client";

import { useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Panel } from "@/components/ui";
import type { Locale } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { MetricSeries, MetricUnit } from "@/models";
import {
  CHART_SIZE,
  LABEL_STYLE,
  MAX_LABELED_SERIES,
  buildPath,
  computeDomain,
  indexAtSvgX,
  labelWidth,
  labeledIndexes,
  nearestPoint,
  projectPoint,
  sampleTimes,
  stackLabelY,
  xTicks,
  yTicks,
  type ChartDomain,
} from "./chart-geometry";
import {
  formatChartTime,
  formatMetricValue,
  formatSeriesLabel,
  latestValue,
  seriesName,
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
// Pourquoi ne pas compter sur la couleur seule : chaque série porte son nom sur une étiquette au bout de sa courbe.
// Les étiquettes reprennent ces classes en bordure (stroke), le texte restant en graphite pour le contraste.
// Pourquoi les teintes de séries et non les couleurs d'état : une courbe orange ou rouge laisserait croire à une alerte.
export const STROKE_CLASSES = [
  "stroke-series-1",
  "stroke-series-2",
  "stroke-series-3",
  "stroke-series-4",
  "stroke-series-5",
  "stroke-series-6",
  "stroke-series-7",
  "stroke-series-8",
] as const;

// Remplissage de même couleur que chaque trait, pour la pastille qui relie une ligne de tableau à sa courbe.
// Pourquoi des noms écrits en entier : Tailwind ne génère que les classes qu'il trouve telles quelles dans le code.
export const FILL_CLASSES: Readonly<
  Record<(typeof STROKE_CLASSES)[number], string>
> = {
  "stroke-series-1": "bg-series-1",
  "stroke-series-2": "bg-series-2",
  "stroke-series-3": "bg-series-3",
  "stroke-series-4": "bg-series-4",
  "stroke-series-5": "bg-series-5",
  "stroke-series-6": "bg-series-6",
  "stroke-series-7": "bg-series-7",
  "stroke-series-8": "bg-series-8",
};

// Étiquette posée au bout d'une courbe : texte et position déjà calculés.
// Pourquoi calculer ici : la position dépend de tout l'ensemble (empilement), pas d'une seule série.
interface EndLabel {
  index: number;
  text: string;
  width: number;
  x: number;
  y: number;
  lastX: number;
  lastY: number;
}

// Étiquettes des séries retenues (plafond de 8), empilées sans chevauchement à droite du dernier point.
// Pourquoi à droite : le dernier point est en bout de fenêtre, la colonne réservée à droite l'accueille.
function buildEndLabels(
  series: MetricSeries[],
  domain: ChartDomain,
  unit: MetricUnit,
  locale: Locale,
): EndLabel[] {
  const candidates = labeledIndexes(
    series.map(latestValue),
    MAX_LABELED_SERIES,
  ).flatMap((index) => {
    const last = series[index].points.at(-1);
    if (!last) {
      return [];
    }
    const [lastX, lastY] = projectPoint(last[0], last[1], domain);
    const text = formatSeriesLabel(
      seriesName(series[index]),
      formatMetricValue(last[1], unit, locale),
    );
    return [{ index, text, width: labelWidth(text), lastX, lastY }];
  });

  const ys = stackLabelY(
    candidates.map((candidate) => candidate.lastY),
    CHART_SIZE.top,
    CHART_SIZE.height - CHART_SIZE.bottom,
  );
  return candidates.map((candidate, position) => ({
    ...candidate,
    // Pourquoi le min : une étiquette trop longue reste dans le viewBox, quitte à toucher la courbe.
    x: Math.min(
      candidate.lastX + LABEL_STYLE.offset,
      CHART_SIZE.width - candidate.width,
    ),
    y: ys[position],
  }));
}

// Courbe en SVG : échelles et tracé lissé par d3 (d3-scale, d3-shape), rendu par React ; axes gradués, étiquettes au
// bout des courbes, survol et clavier. Pourquoi pas d3 pour le DOM : React garde le rendu, d3 ne fait que les calculs.
// Pourquoi une alternative textuelle : la courbe seule n'apprend rien à un lecteur d'écran ; la dernière valeur, le minimum et le maximum sont donnés dans la description du SVG.
// Pourquoi role="img" : le SVG est une image pour l'accessibilité ; le détail est dans sa description, et l'info-bulle suit les flèches.
export function ResourceChart({
  title,
  unit,
  series,
  periodLabel,
}: ResourceChartProps) {
  const { t, locale } = useI18n();
  const domain = computeDomain(series, unit);
  const times = useMemo(() => sampleTimes(series), [series]);
  // Pourquoi un index et non un instant : le clavier avance pas à pas dans les instants existants.
  const [cursor, setCursor] = useState<number | null>(null);
  const [hoveredSeries, setHoveredSeries] = useState<number | null>(null);

  const summaries = series.flatMap((item): SeriesSummary[] => {
    const summary = summarizeSeries(item, unit, locale);
    return summary ? [summary] : [];
  });
  const labels = domain ? buildEndLabels(series, domain, unit, locale) : [];

  const cursorTime = cursor !== null ? times[cursor] : undefined;
  const tooltip =
    domain && cursorTime !== undefined
      ? {
          time: cursorTime,
          x: projectPoint(cursorTime, 0, domain)[0],
          rows: series.flatMap((item, index) => {
            const point = nearestPoint(item.points, cursorTime);
            return point
              ? [
                  {
                    key: index,
                    name: seriesName(item),
                    value: formatMetricValue(point[1], unit, locale),
                  },
                ]
              : [];
          }),
        }
      : null;

  // Pourquoi ignorer un rectangle vide : sans taille réelle, la position du curseur n'a pas de sens.
  function handleMouseMove(event: MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!domain || rect.width <= 0) {
      return;
    }
    const svgX = ((event.clientX - rect.left) / rect.width) * CHART_SIZE.width;
    setCursor(indexAtSvgX(times, svgX, domain));
  }

  // Flèches gauche et droite : l'info-bulle avance d'un instant ; Échap la ferme.
  function handleKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (times.length === 0) {
      return;
    }
    const current = cursor ?? times.length - 1;
    let next: number;
    if (event.key === "ArrowLeft") {
      next = Math.max(0, current - 1);
    } else if (event.key === "ArrowRight") {
      next = Math.min(times.length - 1, current + 1);
    } else if (event.key === "Escape") {
      setCursor(null);
      return;
    } else {
      return;
    }
    event.preventDefault();
    setCursor(next);
  }

  return (
    <Panel title={title}>
      <div className="flex flex-col gap-4">
        {domain ? (
          <div className="relative">
            <svg
              viewBox={`0 0 ${CHART_SIZE.width} ${CHART_SIZE.height}`}
              role="img"
              aria-label={`${title}, ${periodLabel}`}
              tabIndex={0}
              className="focus-visible:ring-signal-strong h-auto w-full rounded-sm focus:outline-none focus-visible:ring-2"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setCursor(null)}
              onKeyDown={handleKeyDown}
              onFocus={() =>
                setCursor(
                  (current) =>
                    current ?? (times.length > 0 ? times.length - 1 : null),
                )
              }
              onBlur={() => setCursor(null)}
            >
              {/* Alternative textuelle : dernière valeur, minimum et maximum de chaque série. */}
              <desc>
                {summaries
                  .map((summary) => t("charts.summary", { ...summary }))
                  .join(". ")}
              </desc>
              {/* Graduations de l'axe Y : valeurs rondes choisies par d3. */}
              {yTicks(domain).map((value) => {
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
                      {formatMetricValue(value, unit, locale)}
                    </text>
                  </g>
                );
              })}
              {/* Graduations de l'axe X : instants ronds de la fenêtre, choisis par d3. */}
              {xTicks(domain).map((value) => {
                const [x] = projectPoint(value, domain.yMin, domain);
                return (
                  <text
                    key={value}
                    x={x}
                    y={CHART_SIZE.height - 8}
                    textAnchor="middle"
                    className="fill-muted text-xs"
                  >
                    {formatChartTime(value, locale)}
                  </text>
                );
              })}
              {series.map((item, index) => {
                if (item.points.length === 0) {
                  return null;
                }
                // Pourquoi atténuer les autres : pendant le survol d'une étiquette, la courbe visée ressort seule.
                const focused = hoveredSeries === index;
                const dimmed = hoveredSeries !== null && !focused;
                return (
                  <path
                    key={index}
                    d={buildPath(item.points, domain)}
                    fill="none"
                    strokeWidth={focused ? 3.5 : 2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    className={`chart-line ${STROKE_CLASSES[index % STROKE_CLASSES.length]} ${dimmed ? "opacity-30" : "opacity-100"}`}
                  />
                );
              })}
              {tooltip ? (
                <line
                  x1={tooltip.x}
                  x2={tooltip.x}
                  y1={CHART_SIZE.top}
                  y2={CHART_SIZE.height - CHART_SIZE.bottom}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  className="stroke-muted"
                />
              ) : null}
              {labels.map((label) => {
                const stroke =
                  STROKE_CLASSES[label.index % STROKE_CLASSES.length];
                const focused = hoveredSeries === label.index;
                const dimmed = hoveredSeries !== null && !focused;
                return (
                  <g
                    key={label.index}
                    data-series-label
                    className={dimmed ? "opacity-30" : "opacity-100"}
                    onMouseEnter={() => setHoveredSeries(label.index)}
                    onMouseLeave={() => setHoveredSeries(null)}
                  >
                    {Math.abs(label.y - label.lastY) >= 1 ? (
                      <line
                        x1={label.lastX}
                        y1={label.lastY}
                        x2={label.x}
                        y2={label.y}
                        strokeWidth={1}
                        className={stroke}
                      />
                    ) : null}
                    <rect
                      x={label.x}
                      y={label.y - LABEL_STYLE.height / 2}
                      width={label.width}
                      height={LABEL_STYLE.height}
                      rx={4}
                      strokeWidth={focused ? 2 : 1.5}
                      className={`fill-paper ${stroke}`}
                    />
                    <text
                      x={label.x + LABEL_STYLE.padX}
                      y={label.y}
                      dominantBaseline="middle"
                      className="fill-graphite text-xs"
                    >
                      {label.text}
                    </text>
                  </g>
                );
              })}
            </svg>
            {tooltip ? (
              <div
                aria-live="polite"
                className="border-line bg-paper pointer-events-none absolute top-0 z-10 rounded-md border px-3 py-2 text-sm shadow-sm"
                style={{
                  left: `${(tooltip.x / CHART_SIZE.width) * 100}%`,
                  transform:
                    tooltip.x > CHART_SIZE.width * 0.6
                      ? "translateX(calc(-100% - 8px))"
                      : "translateX(8px)",
                }}
              >
                <p className="font-medium">
                  {formatChartTime(tooltip.time, locale)}
                </p>
                {tooltip.rows.map((row) => (
                  <p key={row.key} className="flex justify-between gap-4">
                    <span>{row.name}</span>
                    <span className="tabular-nums">{row.value}</span>
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-muted text-sm">
            {t("charts.noData", { period: periodLabel })}
          </p>
        )}
      </div>
    </Panel>
  );
}
