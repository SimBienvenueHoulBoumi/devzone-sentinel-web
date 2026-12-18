import type { MetricSeries, MetricUnit } from "@/models";
import type { StatusLevel } from "@/components/ui";

// Seuils d'une jauge de nœud (en %) : au-delà, la ressource est tendue puis saturée.
// Pourquoi ces seuils : 70 % laisse une marge avant le blocage, 90 % annonce une saturation imminente.
export const GAUGE_WARNING_PERCENT = 70;
export const GAUGE_CRITICAL_PERCENT = 90;

// Formate une valeur de métrique selon son unité, en français (« 41,5 % », « 250 m », « 1,2 Gio »).
// Pourquoi une fonction pure : le même rendu partout (jauges, courbes, Top) et testable sans DOM.
export function formatMetricValue(value: number, unit: MetricUnit): string {
  if (unit === "percent") {
    return `${formatNumber(value)} %`;
  }
  if (unit === "millicores") {
    return `${formatNumber(value)} m`;
  }
  return formatBytes(value);
}

// Nombre au format français, une décimale au plus : lisible sans faux précision.
// Pourquoi une décimale : l'opérateur compare des ordres de grandeur, pas des millièmes.
export function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(
    value,
  );
}

// Octets en unités binaires lisibles (Mio, Gio), car les limites Kubernetes se lisent ainsi.
// Pourquoi 1024 : la mémoire d'un conteneur se compte en puissances de deux.
export function formatBytes(bytes: number): string {
  const units = ["o", "Kio", "Mio", "Gio", "Tio"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${formatNumber(value)} ${units[index]}`;
}

// Heure seule d'un point de courbe (« 14:05 »), à partir d'un instant Unix en secondes.
// Pourquoi l'heure seule : la période est affichée à côté, l'heure suffit pour repérer un pic.
export function formatChartTime(unixSeconds: number): string {
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(unixSeconds * 1000));
}

// Longueur maximale du nom dans une étiquette de courbe : au-delà, le nom est tronqué avec « … ».
// Pourquoi 12 : l'étiquette doit tenir dans la colonne réservée à droite du graphique.
export const LABEL_NAME_MAX = 12;

// Texte d'une étiquette de courbe : « nom · dernière valeur », nom tronqué si besoin.
// Pourquoi une seule chaîne : le texte reste lisible d'un bloc par les lecteurs d'écran et les tests.
export function formatSeriesLabel(name: string, value: string): string {
  const shortName =
    name.length > LABEL_NAME_MAX
      ? `${name.slice(0, LABEL_NAME_MAX - 1)}…`
      : name;
  return `${shortName} · ${value}`;
}

// Dernière valeur d'une série, ou null si elle n'a aucun point dans la fenêtre.
// Pourquoi la fin du tableau : les points sont chronologiques, le plus récent est le dernier.
export function latestValue(series: MetricSeries): number | null {
  const last = series.points.at(-1);
  return last ? last[1] : null;
}

// Nom lisible d'une série : le nom de la cible, à défaut la portée (ex. « node-1 », « shop/api »).
// Pourquoi ce repli : une série sans nom reste identifiable plutôt que vide.
export function seriesName(series: MetricSeries): string {
  return series.labels.name ?? series.labels.scope ?? "";
}

// Résumé textuel d'une série : dernière valeur, minimum et maximum ; c'est l'alternative lue par les lecteurs d'écran.
// Pourquoi null sans point : une courbe vide ne doit pas annoncer de faux minimum.
export interface SeriesSummary {
  name: string;
  last: string;
  min: string;
  max: string;
}

// Construit le résumé d'une série ; renvoie null si elle n'a aucun point.
// Pourquoi calculer min et max ici : l'alternative textuelle doit refléter exactement les données du graphique.
export function summarizeSeries(
  series: MetricSeries,
  unit: MetricUnit,
): SeriesSummary | null {
  const values = series.points.map((point) => point[1]);
  const last = latestValue(series);
  if (last === null) {
    return null;
  }
  return {
    name: seriesName(series),
    last: formatMetricValue(last, unit),
    min: formatMetricValue(Math.min(...values), unit),
    max: formatMetricValue(Math.max(...values), unit),
  };
}

// Niveau d'une jauge en pourcentage : sain, attention, critique, ou inconnu sans valeur.
// Pourquoi un niveau et pas seulement une couleur : le niveau est affiché par une pastille avec icône et mot.
export function gaugeLevel(percent: number | null): StatusLevel {
  if (percent === null) {
    return "unknown";
  }
  if (percent >= GAUGE_CRITICAL_PERCENT) {
    return "critical";
  }
  if (percent >= GAUGE_WARNING_PERCENT) {
    return "warning";
  }
  return "ok";
}
