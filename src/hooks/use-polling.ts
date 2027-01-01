"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ForbiddenError } from "@/services/http";

// État exposé par les hooks de rafraîchissement : dernières données reçues, erreur de la dernière tentative et date de mise à jour.
// Pourquoi garder les données : une erreur passagère ne doit pas vider l'écran, l'utilisateur voit l'âge des données.
export interface PollingState<T> {
  data: T | null;
  error: Error | null;
  // Moment de la dernière réception réussie ; sert à afficher l'âge des données.
  updatedAt: Date | null;
  // Vrai tant que la première réponse n'est pas arrivée ni en erreur.
  loading: boolean;
  // Vrai après une 403 : l'interface affiche l'accès refusé et ne rafraîchit plus.
  forbidden: boolean;
  // Se termine avec la lecture en cours, réussie ou non.
  refresh: () => Promise<void>;
}

// Options du rafraîchissement : période, et clé qui identifie la requête courante.
// Pourquoi une clé : quand les paramètres changent (période, portée), les données de l'ancienne requête ne doivent pas s'afficher pour la nouvelle.
// « enabled » à faux suspend le rafraîchissement sans le démonter (ex. attente d'un événement externe).
export interface PollingOptions {
  intervalMs: number;
  key?: string;
  enabled?: boolean;
}

// Contenu gardé en mémoire, étiqueté par la clé de la requête qui l'a produit.
// Pourquoi un seul objet : données, erreur et date changent ensemble, et une seule mise à jour d'état suffit.
interface Snapshot<T> {
  key: string;
  data: T | null;
  error: Error | null;
  updatedAt: Date | null;
  forbidden: boolean;
}

// Snapshot vide pour une clé donnée : utilisé tant qu'aucune réponse n'est arrivée pour cette clé.
// Pourquoi une fabrique : évite de partager un même objet mutable entre plusieurs clés.
function emptySnapshot<T>(key: string): Snapshot<T> {
  return { key, data: null, error: null, updatedAt: null, forbidden: false };
}

// Rafraîchit des données toutes les `intervalMs`, en pause quand l'onglet est caché.
// Pourquoi une seule effet : le minuteur, la pause et le démontage partagent le même cycle de vie, sans fuite.
// Pourquoi ignorer les erreurs passagères : on garde les dernières données ; seule une 403 arrête le rafraîchissement.
export function usePolling<T>(
  load: () => Promise<T>,
  options: PollingOptions,
): PollingState<T> {
  const { intervalMs } = options;
  const key = options.key ?? "";
  const enabled = options.enabled ?? true;
  const [snapshot, setSnapshot] = useState<Snapshot<T>>(() =>
    emptySnapshot<T>(key),
  );

  // Pourquoi une référence : changer de fonction de chargement ne doit pas relancer le minuteur à chaque rendu.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  // Pourquoi une référence vers run : le bouton « Actualiser » doit déclencher le même chargement que le minuteur.
  const runRef = useRef<() => Promise<void>>(() => Promise.resolve());

  useEffect(() => {
    // Pourquoi sortir tôt : sans activation, aucun minuteur ni appel ; le cycle reprend quand enabled redevient vrai.
    if (!enabled) {
      return;
    }
    // Pourquoi ces variables locales à l'effet : chaque montage (et chaque changement de clé) a son propre cycle, sans état partagé.
    let active = true;
    let stopped = false;
    let inFlight: Promise<void> | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    // Lance un chargement ; un seul à la fois, pour qu'une réponse lente ne se double pas d'une autre.
    function run(): Promise<void> {
      if (stopped) {
        return Promise.resolve();
      }
      inFlight ??= read().finally(() => {
        inFlight = null;
      });
      return inFlight;
    }

    async function read(): Promise<void> {
      try {
        const result = await loadRef.current();
        if (!active) {
          return;
        }
        setSnapshot({
          key,
          data: result,
          error: null,
          updatedAt: new Date(),
          forbidden: false,
        });
      } catch (cause) {
        if (!active) {
          return;
        }
        if (cause instanceof ForbiddenError) {
          // Pourquoi arrêter : un refus de droits ne se répare pas en réessayant, on cesse d'interroger l'API.
          stopped = true;
          stop();
          setSnapshot({ ...emptySnapshot<T>(key), forbidden: true });
          return;
        }
        // Pourquoi garder data : l'échec passager ne doit pas effacer ce que l'utilisateur voit déjà.
        const error =
          cause instanceof Error ? cause : new Error("Unknown error");
        setSnapshot((previous) => ({
          ...(previous.key === key ? previous : emptySnapshot<T>(key)),
          error,
        }));
      }
    }

    // Démarre le minuteur une seule fois, sauf si le rafraîchissement est arrêté.
    function start(): void {
      if (timer === undefined && !stopped) {
        timer = setInterval(() => void run(), intervalMs);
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

    runRef.current = run;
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
  }, [key, intervalMs, enabled]);

  // Pourquoi useCallback : la fonction reste stable d'un rendu à l'autre, utilisable dans des dépendances.
  const refresh = useCallback(() => runRef.current(), []);

  // Pourquoi ignorer un snapshot d'une autre clé : les données d'une période précédente ne doivent jamais s'afficher pour la période courante.
  const current = snapshot.key === key ? snapshot : emptySnapshot<T>(key);

  return {
    data: current.data,
    error: current.error,
    updatedAt: current.updatedAt,
    loading:
      current.data === null && current.error === null && !current.forbidden,
    forbidden: current.forbidden,
    refresh,
  };
}
