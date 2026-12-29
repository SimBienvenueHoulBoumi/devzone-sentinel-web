import type { StatusLevel } from "@/components/ui/tones";
import type { MetricSeries } from "@/models";
import { latestValue, seriesName } from "./metrics-format";

// Une ligne du panneau « Mémoire déclarée » : un namespace, sa mémoire utilisée et sa mémoire déclarée (requests).
export interface DeclaredMemoryRow {
  name: string;
  used: number | null;
  declared: number | null;
  // Mémoire cible recommandée par le VPA (null sans VPA ou sans recommandation encore calculée).
  recommended: number | null;
  // Vrai si l'usage dépasse DECLARED_PRESSURE_PERCENT de la mémoire déclarée : l'éviction le visera en premier.
  pressure: boolean;
}

// Seuil d'alerte : au-delà de ce pourcentage de sa mémoire déclarée, un namespace est signalé.
export const DECLARED_PRESSURE_PERCENT = 80;

// Bilan du panneau : totaux et nombre de namespaces qui consomment sans rien déclarer.
export interface DeclaredMemorySummary {
  rows: DeclaredMemoryRow[];
  used: number;
  declared: number;
  undeclared: number;
  // Nombre de namespaces au-delà du seuil d'alerte.
  pressured: number;
  // Plus grande valeur affichée : échelle commune des barres.
  max: number;
}

// Croise l'usage (metric=memory) et la mémoire déclarée (metric=memory_request) par namespace,
// puis trie par usage décroissant.
// Pourquoi croiser par nom : les deux requêtes renvoient leurs séries dans un ordre quelconque.
// Règle pure : aucun effet de bord, testable sans DOM.
export function buildDeclaredMemory(
  usedSeries: MetricSeries[],
  declaredSeries: MetricSeries[],
  recommendedSeries: MetricSeries[] = [],
): DeclaredMemorySummary {
  const byName = new Map<string, DeclaredMemoryRow>();
  const row = (name: string) => {
    let r = byName.get(name);
    if (!r) {
      r = {
        name,
        used: null,
        declared: null,
        recommended: null,
        pressure: false,
      };
      byName.set(name, r);
    }
    return r;
  };
  usedSeries.forEach((s) => {
    row(seriesName(s)).used = latestValue(s);
  });
  declaredSeries.forEach((s) => {
    row(seriesName(s)).declared = latestValue(s);
  });
  recommendedSeries.forEach((s) => {
    // une recommandation seule (namespace sans pod mesuré) n'ajoute pas de ligne
    const r = byName.get(seriesName(s));
    if (r) {
      r.recommended = latestValue(s);
    }
  });
  byName.forEach((r) => {
    r.pressure =
      !!r.declared &&
      r.used !== null &&
      r.used * 100 > r.declared * DECLARED_PRESSURE_PERCENT;
  });
  const rows = [...byName.values()].sort(
    (a, b) => (b.used ?? -1) - (a.used ?? -1),
  );
  const sum = (pick: (r: DeclaredMemoryRow) => number | null) =>
    rows.reduce((total, r) => total + (pick(r) ?? 0), 0);
  return {
    rows,
    used: sum((r) => r.used),
    declared: sum((r) => r.declared),
    undeclared: rows.filter((r) => (r.used ?? 0) > 0 && !r.declared).length,
    pressured: rows.filter((r) => r.pressure).length,
    max: Math.max(
      0,
      ...rows.map((r) =>
        Math.max(r.used ?? 0, r.declared ?? 0, r.recommended ?? 0),
      ),
    ),
  };
}

// Niveau d'un namespace : attention près de sa déclaration, information sans déclaration (rien à comparer), sinon sain.
export function memoryLevel(row: DeclaredMemoryRow): StatusLevel {
  if (!row.declared) {
    return "info";
  }
  return row.pressure ? "warning" : "ok";
}
