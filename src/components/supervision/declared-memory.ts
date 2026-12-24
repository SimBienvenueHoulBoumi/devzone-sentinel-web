import type { MetricSeries } from "@/models";
import { latestValue, seriesName } from "./metrics-format";

// Une ligne du panneau « Mémoire déclarée » : un namespace, sa mémoire utilisée et sa mémoire déclarée (requests).
export interface DeclaredMemoryRow {
  name: string;
  used: number | null;
  declared: number | null;
}

// Bilan du panneau : totaux et nombre de namespaces qui consomment sans rien déclarer.
export interface DeclaredMemorySummary {
  rows: DeclaredMemoryRow[];
  used: number;
  declared: number;
  undeclared: number;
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
): DeclaredMemorySummary {
  const byName = new Map<string, DeclaredMemoryRow>();
  const row = (name: string) => {
    let r = byName.get(name);
    if (!r) {
      r = { name, used: null, declared: null };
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
    max: Math.max(
      0,
      ...rows.map((r) => Math.max(r.used ?? 0, r.declared ?? 0)),
    ),
  };
}
