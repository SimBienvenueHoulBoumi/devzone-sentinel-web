"use client";

import { useCallback, useMemo } from "react";
import type { MetricsQuery, MetricsResponse } from "@/models";
import { getMetrics } from "@/services/metrics.service";
import { useClusterScope } from "./cluster-scope";
import { usePolling, type PollingState } from "./use-polling";

// Période de rafraîchissement des métriques : plus lente que la supervision, les séries bougent moins vite.
export const METRICS_REFRESH_INTERVAL_MS = 30_000;

// Rafraîchit une requête de métriques toutes les 30 s ; une nouvelle requête (autre période ou portée) recharge tout de suite.
// Pourquoi memo sur les champs : un objet recréé à chaque rendu relancerait le chargement sans changement réel.
export function useMetrics(query: MetricsQuery): PollingState<MetricsResponse> {
  const { metric, scope, name, range, step } = query;
  const { id: cluster } = useClusterScope();
  const stableQuery = useMemo(
    () => ({ metric, scope, name, range, step }),
    [metric, scope, name, range, step],
  );
  // Pourquoi une clé texte : elle change exactement quand un paramètre change, et sert à ignorer les réponses périmées.
  const key = `${metric}|${scope}|${name ?? ""}|${range}|${step}|${cluster}`;
  const load = useCallback(
    () => getMetrics(stableQuery, undefined, cluster),
    [stableQuery, cluster],
  );
  return usePolling(load, { intervalMs: METRICS_REFRESH_INTERVAL_MS, key });
}
