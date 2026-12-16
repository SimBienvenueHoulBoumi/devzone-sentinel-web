"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ForbiddenError } from "@/services/http";

// Période de rafraîchissement de la supervision : assez fréquente pour voir une panne, assez lente pour ne pas saturer l'API.
export const REFRESH_INTERVAL_MS = 15_000;

// État exposé par le hook : dernières données reçues, erreur de la dernière tentative et date de mise à jour.
// Pourquoi garder les données : une erreur passagère ne doit pas vider l'écran, l'utilisateur voit l'âge des données.
export interface SupervisionState<T> {
  data: T | null;
  error: Error | null;
  // Moment de la dernière réception réussie ; sert à afficher l'âge des données.
  updatedAt: Date | null;
  // Vrai tant que la première réponse n'est pas arrivée ni en erreur.
  loading: boolean;
  // Vrai après une 403 : l'interface affiche l'accès refusé et ne rafraîchit plus.
  forbidden: boolean;
  refresh: () => void;
}

// Rafraîchit des données de supervision toutes les 15 s, en pause quand l'onglet est caché.
// Pourquoi une seule effet : le minuteur, la pause et le démontage partagent le même cycle de vie, sans fuite.
// Pourquoi ignorer les erreurs passagères : on garde les dernières données ; seule une 403 arrête le rafraîchissement.
export function useSupervision<T>(load: () => Promise<T>): SupervisionState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [forbidden, setForbidden] = useState(false);

  // Pourquoi une référence : changer de fonction de chargement ne doit pas relancer le minuteur à chaque rendu.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  // Pourquoi une référence vers run : le bouton « Actualiser » doit déclencher le même chargement que le minuteur.
  const runRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    // Pourquoi ces variables locales à l'effet : chaque montage a son propre cycle, sans état partagé entre instances.
    let active = true;
    let stopped = false;
    let inFlight = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    // Lance un chargement ; un seul à la fois, pour qu'une réponse lente ne se double pas d'une autre.
    async function run(): Promise<void> {
      if (inFlight || stopped) {
        return;
      }
      inFlight = true;
      try {
        const result = await loadRef.current();
        if (!active) {
          return;
        }
        setData(result);
        setError(null);
        setUpdatedAt(new Date());
      } catch (cause) {
        if (!active) {
          return;
        }
        if (cause instanceof ForbiddenError) {
          // Pourquoi arrêter : un refus de droits ne se répare pas en réessayant, on cesse d'interroger l'API.
          stopped = true;
          stop();
          setForbidden(true);
          return;
        }
        // Pourquoi garder data : l'échec passager ne doit pas effacer ce que l'utilisateur voit déjà.
        setError(cause instanceof Error ? cause : new Error("Erreur inconnue"));
      } finally {
        inFlight = false;
      }
    }

    // Démarre le minuteur une seule fois, sauf si la supervision est arrêtée.
    function start(): void {
      if (timer === undefined && !stopped) {
        timer = setInterval(() => void run(), REFRESH_INTERVAL_MS);
      }
    }

    // Arrête le minuteur ; il redémarrera au retour de l'onglet.
    function stop(): void {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
    }

    // Pourquoi pauser quand l'onglet est caché : inutile d'interroger l'API pour un écran que personne ne regarde.
    // Pourquoi rafraîchir au retour : les données ont pu vieillir pendant la pause.
    function onVisibilityChange(): void {
      if (document.visibilityState === "hidden") {
        stop();
        return;
      }
      void run();
      start();
    }

    runRef.current = () => void run();
    document.addEventListener("visibilitychange", onVisibilityChange);
    // Pourquoi attendre un onglet visible au montage : un onglet ouvert en arrière-plan ne charge rien avant d'être vu.
    if (document.visibilityState !== "hidden") {
      void run();
      start();
    }

    return () => {
      active = false;
      stopped = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // Pourquoi useCallback : la fonction reste stable d'un rendu à l'autre, utilisable dans des dépendances.
  const refresh = useCallback(() => runRef.current(), []);

  return {
    data,
    error,
    updatedAt,
    loading: data === null && error === null && !forbidden,
    forbidden,
    refresh,
  };
}
