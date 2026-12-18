import type { MetricSeries, MetricUnit } from "@/models";

// Dimensions du graphique en repère SVG : la zone de tracé laisse la place aux graduations à gauche et en bas,
// et une colonne à droite pour les étiquettes au bout des courbes.
// Pourquoi un repère fixe : le graphique se redimensionne avec son conteneur (viewBox), sans calcul au pixel près.
export const CHART_SIZE = {
  width: 640,
  height: 240,
  left: 56,
  right: 160,
  top: 16,
  bottom: 28,
} as const;

// Géométrie d'une étiquette : hauteur, décalage depuis le dernier point, marge intérieure et largeur moyenne d'un caractère.
// Pourquoi une largeur estimée : le SVG ne mesure pas le texte ; 6,6 unités suffisent pour un texte de 12 px.
export const LABEL_STYLE = {
  height: 18,
  gap: 3,
  offset: 8,
  padX: 6,
  charWidth: 6.6,
} as const;

// Au-delà de ce nombre de séries, seules les plus fortes dernières valeurs gardent une étiquette.
// Pourquoi 8 : au-delà, les étiquettes se chevauchent et ne se lisent plus.
export const MAX_LABELED_SERIES = 8;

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

// Largeur estimée d'une étiquette, marges comprises.
// Pourquoi estimer : le texte n'a pas de mesure dans le repère SVG, une approximation par caractère suffit.
export function labelWidth(text: string): number {
  return round(text.length * LABEL_STYLE.charWidth + 2 * LABEL_STYLE.padX);
}

// Répartit verticalement des étiquettes (ordonnées souhaitées, centres) sans chevauchement.
// Renvoie les ordonnées dans le même ordre que l'entrée. Chaque étiquette garde un écart minimal
// (hauteur + espace) avec la suivante, et reste dans [top, bottom] : passe avant pour éviter les
// chevauchements, passe arrière pour rabattre la pile collée en bas de zone.
// Pourquoi deux passes : une pile au même niveau doit s'étaler des deux côtés sans sortir du graphique.
// Limite : si la pile ne tient pas dans la zone, les étiquettes se chevauchent (impossible avec 8 séries max).
export function stackLabelY(
  desired: number[],
  top: number,
  bottom: number,
): number[] {
  const step = LABEL_STYLE.height + LABEL_STYLE.gap;
  const low = top + LABEL_STYLE.height / 2;
  const high = bottom - LABEL_STYLE.height / 2;
  const order = desired
    .map((_, index) => index)
    .sort((a, b) => desired[a] - desired[b]);

  const placed = new Array<number>(desired.length).fill(low);
  let previous = -Infinity;
  for (const index of order) {
    const y = Math.max(desired[index], low, previous + step);
    placed[index] = y;
    previous = y;
  }

  let next = Infinity;
  for (const index of [...order].reverse()) {
    const y = Math.min(placed[index], high, next - step);
    placed[index] = round(y);
    next = y;
  }
  return placed;
}

// Point de donnée le plus proche d'un instant donné, ou null si la série est vide.
// Pourquoi le plus proche : deux séries ne partagent pas toujours exactement les mêmes instants.
export function nearestPoint(
  points: [number, number][],
  x: number,
): [number, number] | null {
  let best: [number, number] | null = null;
  for (const point of points) {
    if (best === null || Math.abs(point[0] - x) < Math.abs(best[0] - x)) {
      best = point;
    }
  }
  return best;
}

// Instants distincts de toutes les séries, triés : ce sont les pas du survol et du clavier.
export function sampleTimes(series: MetricSeries[]): number[] {
  const times = new Set(series.flatMap((item) => item.points.map((p) => p[0])));
  return [...times].sort((a, b) => a - b);
}

// Index de l'instant le plus proche de l'abscisse SVG pointée, ou null hors de la zone de tracé.
// Pourquoi null hors zone : le survol des marges ne doit pas afficher une info-bulle.
export function indexAtSvgX(
  times: number[],
  svgX: number,
  domain: ChartDomain,
): number | null {
  const left = CHART_SIZE.left;
  const right = CHART_SIZE.width - CHART_SIZE.right;
  if (times.length === 0 || svgX < left || svgX > right) {
    return null;
  }
  const x =
    domain.xMin +
    ((svgX - left) / (right - left)) * (domain.xMax - domain.xMin);
  let bestIndex = 0;
  for (let index = 1; index < times.length; index += 1) {
    if (Math.abs(times[index] - x) < Math.abs(times[bestIndex] - x)) {
      bestIndex = index;
    }
  }
  return bestIndex;
}

// Indices des séries à étiqueter : celles dont la dernière valeur est la plus forte, dans la limite demandée.
// Pourquoi trier par dernière valeur : au-delà du plafond, on garde les séries les plus chargées.
// Les séries sans valeur ne sont jamais étiquetées.
export function labeledIndexes(
  lastValues: (number | null)[],
  max: number,
): number[] {
  return lastValues
    .map((value, index) => ({ value, index }))
    .filter(
      (item): item is { value: number; index: number } => item.value !== null,
    )
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .slice(0, max)
    .map((item) => item.index)
    .sort((a, b) => a - b);
}

// Arrondi à deux décimales, pour un balisage SVG court et stable.
// Pourquoi une fonction dédiée : le même arrondi est appliqué partout dans le tracé.
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
