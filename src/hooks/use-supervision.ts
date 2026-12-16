"use client";

import { usePolling, type PollingState } from "./use-polling";

// Période de rafraîchissement de la supervision : assez fréquente pour voir une panne, assez lente pour ne pas saturer l'API.
export const REFRESH_INTERVAL_MS = 15_000;

// État exposé par le hook de supervision : même forme que le rafraîchissement générique.
export type SupervisionState<T> = PollingState<T>;

// Rafraîchit des données de supervision toutes les 15 s, en pause quand l'onglet est caché.
// Pourquoi un wrapper : la logique de rafraîchissement est commune à la supervision et aux métriques ; seule la période change.
export function useSupervision<T>(load: () => Promise<T>): SupervisionState<T> {
  return usePolling(load, { intervalMs: REFRESH_INTERVAL_MS });
}
