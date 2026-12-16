import type { MetricSeries, MetricUnit } from "@/models";

// Dimensions du graphique en repère SVG : la zone de tracé laisse la place aux graduations à gauche et en bas.
// Pourquoi un repère fixe : le graphique se redimensionne avec son conteneur (viewBox), sans calcul au pixel près.
export const CHART_SIZE = {
  width: 640,
  height: 240,
  left: 56,
  right: 16,
  top: 16,
  bottom: 28,
} as const;

// Étendue des axes : bornes en temps (secondes Unix) et en valeur.
export interface ChartDomain {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

// Calcule l'étendue commune d'un ensemble de séries.
// Pourquoi 0 à 100 pour un pourcentage : une échelle fixe évite qu'un creux paraisse un pic.
// Pourquoi 0 à max pour les autres unités : la courbe occupe toute la hauteur sans dépasser.
// Renvoie null sans aucun point, pour que l'appelant affiche un état vide.
export function computeDomain(
  series: MetricSeries[],
  unit: MetricUnit,
): ChartDomain | null {
  const points = series.flatMap((item) => item.points);
  if (points.length === 0) {
    return null;
  }
  const xs = points.map((point) => point[0]);
  const xMin = Math.min(...xs);
  // Pourquoi +1 si la fenêtre est un seul instant : évite une division par zéro au tracé.
  const xMax = Math.max(...xs) === xMin ? xMin + 1 : Math.max(...xs);
  const maxValue = Math.max(...points.map((point) => point[1]));
  const yMax = unit === "percent" ? 100 : maxValue > 0 ? maxValue : 1;
  return { xMin, xMax, yMin: 0, yMax };
}

// Projette un point de donnée dans le repère SVG (l'axe Y est inversé : 0 en bas).
// Pourquoi cette projection séparée : elle est pure, et le tracé comme les graduations s'en servent de la même façon.
export function projectPoint(
  x: number,
  y: number,
  domain: ChartDomain,
): [number, number] {
  const plotWidth = CHART_SIZE.width - CHART_SIZE.left - CHART_SIZE.right;
  const plotHeight = CHART_SIZE.height - CHART_SIZE.top - CHART_SIZE.bottom;
  const px =
    CHART_SIZE.left +
    ((x - domain.xMin) / (domain.xMax - domain.xMin)) * plotWidth;
  const py =
    CHART_SIZE.top +
    plotHeight -
    ((y - domain.yMin) / (domain.yMax - domain.yMin)) * plotHeight;
  return [round(px), round(py)];
}

// Chaîne « x,y x,y … » attendue par l'élément polyline du SVG.
// Pourquoi arrondir : deux décimales suffisent à l'œil et allègent le balisage.
export function buildPolyline(
  points: [number, number][],
  domain: ChartDomain,
): string {
  return points.map(([x, y]) => projectPoint(x, y, domain).join(",")).join(" ");
}

// Arrondi à deux décimales, pour un balisage SVG court et stable.
// Pourquoi une fonction dédiée : le même arrondi est appliqué partout dans le tracé.
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
