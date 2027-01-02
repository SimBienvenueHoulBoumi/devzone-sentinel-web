"use client";

import type { HistoryRecord, SupervisedApp } from "@/models";
import { getApps } from "@/services/apps.service";
import { getHistory } from "@/services/history.service";
import { useClusterScope } from "./cluster-scope";
import { usePolling, type PollingState } from "./use-polling";

// Période de rafraîchissement de la supervision : assez fréquente pour voir une panne, assez lente pour ne pas saturer l'API.
export const REFRESH_INTERVAL_MS = 15_000;

// État exposé par le hook de supervision : même forme que le rafraîchissement générique.
export type SupervisionState<T> = PollingState<T>;

// Rafraîchit des données de supervision toutes les 15 s, en pause quand l'onglet est caché.
// Pourquoi un wrapper : la logique de rafraîchissement est commune à la supervision et aux métriques ; seule la période change.
// « key » : le cluster lu. Les données d'un autre ne restent jamais à l'écran après un changement.
export function useSupervision<T>(
  load: () => Promise<T>,
  key = "",
): SupervisionState<T> {
  return usePolling(load, { intervalMs: REFRESH_INTERVAL_MS, key });
}

// Applications du cluster montré.
export function useApps(): SupervisionState<SupervisedApp[]> {
  const { id } = useClusterScope();
  return useSupervision(() => getApps(undefined, id), id);
}

// Réparations du cluster montré.
export function useHistory(): SupervisionState<HistoryRecord[]> {
  const { id } = useClusterScope();
  return useSupervision(() => getHistory(undefined, undefined, id), id);
}
