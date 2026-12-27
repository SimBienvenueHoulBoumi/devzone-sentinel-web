import type { MetricSeries } from "@/models";
import { FILL_CLASSES, STROKE_CLASSES } from "./ResourceChart";
import {
  GAUGE_WARNING_PERCENT,
  latestValue,
  seriesName,
} from "./metrics-format";
import { appDetailPath } from "./app-links";

// Dernière valeur, minimum et maximum d'une série sur la fenêtre affichée.
export interface ResourceValues {
  last: number | null;
  min: number | null;
  max: number | null;
}

// Une ligne du panneau « Valeurs actuelles » : un nœud, avec ses usages CPU et
// mémoire, et la classe de couleur de sa courbe pour faire le lien avec le graphique.
export interface ResourceRow {
  name: string;
  // Classe de fond de la pastille, de la couleur de la courbe du même élément.
  colorClass: string;
  cpu: ResourceValues;
  memory: ResourceValues;
  cpuSaturated: boolean;
}

// Fusionne les séries CPU et mémoire par nom de série, calcule la dernière
// valeur, le minimum et le maximum de chaque côté, et trie par CPU actuel
// décroissant (les séries sans donnée passent en fin).
// Règle pure : aucun effet de bord, facilement testable sans DOM.
export function buildResourceRows(
  cpuSeries: MetricSeries[],
  memorySeries: MetricSeries[],
): ResourceRow[] {
  const colorByName = new Map<string, string>();
  cpuSeries.forEach((item, index) => {
    colorByName.set(
      seriesName(item),
      FILL_CLASSES[STROKE_CLASSES[index % STROKE_CLASSES.length]],
    );
  });

  const memByName = new Map<string, MetricSeries>();
  memorySeries.forEach((item) => {
    memByName.set(seriesName(item), item);
  });

  const rows: ResourceRow[] = cpuSeries.map((item) => {
    const name = seriesName(item);
    const mem = memByName.get(name) ?? null;
    const cpuValues = item.points.map((point) => point[1]);
    const memValues = mem ? mem.points.map((point) => point[1]) : [];
    const cpuLast = latestValue(item);
    const memLast = mem ? latestValue(mem) : null;
    return {
      name,
      colorClass: colorByName.get(name) ?? FILL_CLASSES[STROKE_CLASSES[0]],
      cpu: {
        last: cpuLast,
        min: cpuValues.length ? Math.min(...cpuValues) : null,
        max: cpuValues.length ? Math.max(...cpuValues) : null,
      },
      memory: {
        last: memLast,
        min: memValues.length ? Math.min(...memValues) : null,
        max: memValues.length ? Math.max(...memValues) : null,
      },
      cpuSaturated: cpuLast !== null && cpuLast >= GAUGE_WARNING_PERCENT,
    };
  });

  rows.sort((a, b) => {
    const left = a.cpu.last ?? -1;
    const right = b.cpu.last ?? -1;
    return right - left;
  });

  return rows;
}

// Ligne du classement des applications : nom, namespace, dernière CPU, dernière
// mémoire, trié par CPU décroissant.
export interface TopAppRow {
  name: string;
  namespace: string;
  cpuLast: number | null;
  memoryLast: number | null;
}

// Fusionne les séries CPU et mémoire d'applications par nom (« namespace/nom »),
// trie par dernière valeur CPU décroissante.
// Pourquoi pure : le classement est calculé sans DOM, donc testable sans rendu.
export function buildTopAppRows(
  cpuSeries: MetricSeries[],
  memorySeries: MetricSeries[],
): TopAppRow[] {
  const rows = new Map<string, TopAppRow>();

  const ensureRow = (fullName: string): TopAppRow => {
    let row = rows.get(fullName);
    if (!row) {
      const separator = fullName.indexOf("/");
      const namespace =
        separator > 0 && separator < fullName.length - 1
          ? fullName.slice(0, separator)
          : "";
      const name =
        separator > 0 && separator < fullName.length - 1
          ? fullName.slice(separator + 1)
          : fullName;
      row = { name, namespace, cpuLast: null, memoryLast: null };
      rows.set(fullName, row);
    }
    return row;
  };

  for (const series of cpuSeries) {
    const row = ensureRow(seriesName(series));
    row.cpuLast = latestValue(series) ?? row.cpuLast;
  }
  for (const series of memorySeries) {
    const row = ensureRow(seriesName(series));
    row.memoryLast = latestValue(series) ?? row.memoryLast;
  }

  return Array.from(rows.values()).sort((a, b) => {
    const left = a.cpuLast ?? -Infinity;
    const right = b.cpuLast ?? -Infinity;
    return right - left;
  });
}

// Chemin de détail d'une application à partir du nom complet d'une série.
// Pourquoi centralisé : le lien du tableau et celui du détail utilisent la
// même construction d'URL.
export function topAppDetailPath(fullName: string): string | null {
  const separator = fullName.indexOf("/");
  if (separator <= 0 || separator === fullName.length - 1) {
    return null;
  }
  return appDetailPath(
    fullName.slice(0, separator),
    fullName.slice(separator + 1),
  );
}
