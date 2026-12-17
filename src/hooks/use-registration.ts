"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  ClusterRegistration,
  ClusterRegistrationRequest,
  RegistrationPhase,
} from "@/models";
import { createRegistration, getClusters } from "@/services/clusters.service";
import { ForbiddenError } from "@/services/http";
import { getSetupStatus } from "@/services/setup.service";
import { usePolling } from "./use-polling";

// Période d'actualisation pendant l'attente de l'agent : assez courte pour un retour rapide à l'écran.
export const REGISTRATION_POLL_INTERVAL_MS = 3_000;

// Ce que l'écran d'attente lit : la plateforme a-t-elle un cluster connecté, et lequel.
interface WatchStatus {
  connected: boolean;
  clusterName: string | null;
}

// Interroge les deux points d'entrée de l'état, en parallèle.
// Pourquoi les deux : /api/setup fait foi pour la garde, /api/clusters donne le nom affiché au succès.
async function loadWatchStatus(): Promise<WatchStatus> {
  const [setup, clusters] = await Promise.all([
    getSetupStatus(),
    getClusters(),
  ]);
  const connected = clusters.find((cluster) => cluster.status === "connected");
  return {
    connected: setup.clusterConnected,
    clusterName: connected?.name ?? null,
  };
}

// État exposé à l'écran de connexion : phase, commande courante, nom du cluster et erreur de création.
export interface RegistrationState {
  phase: RegistrationPhase;
  registration: ClusterRegistration | null;
  clusterName: string | null;
  error: string | null;
  submit: (request: ClusterRegistrationRequest) => Promise<void>;
  renew: () => Promise<void>;
}

// Gère une commande d'installation d'agent : création, attente avec actualisation, expiration et renouvellement.
// Pourquoi le jeton reste ici et nulle part ailleurs : il vit dans l'état de l'écran et disparaît avec lui, sans stockage.
// Pourquoi on ne garde que la demande (nom, environnement) pour renouveler : jamais le jeton précédent.
export function useRegistration(): RegistrationState {
  const [request, setRequest] = useState<ClusterRegistrationRequest | null>(
    null,
  );
  const [registration, setRegistration] = useState<ClusterRegistration | null>(
    null,
  );
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Horloge de l'écran : mise à jour à l'échéance du jeton, pour passer en « expiré » sans attendre une actualisation.
  const [now, setNow] = useState(() => Date.now());

  const expired =
    registration !== null && now >= registration.expiresAt.getTime();

  const watch = usePolling(loadWatchStatus, {
    intervalMs: REGISTRATION_POLL_INTERVAL_MS,
    key: registration?.registrationId ?? "",
    // Pourquoi couper à l'expiration : un jeton périmé ne peut plus aboutir, interroger l'API ne sert à rien.
    enabled: registration !== null && !expired,
  });

  const connected = registration !== null && watch.data?.connected === true;

  // Pourquoi un minuteur : l'expiration doit s'afficher à l'heure prévue, même si aucune réponse n'arrive.
  useEffect(() => {
    if (registration === null) {
      return;
    }
    const delay = Math.max(0, registration.expiresAt.getTime() - Date.now());
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [registration]);

  const submit = useCallback(async (next: ClusterRegistrationRequest) => {
    setRequest(next);
    setError(null);
    setCreating(true);
    try {
      const created = await createRegistration(next);
      setNow(Date.now());
      setRegistration(created);
    } catch (cause) {
      setError(
        cause instanceof ForbiddenError
          ? "Vous n'avez pas le droit de générer une commande d'installation."
          : "La commande n'a pas pu être générée. Réessayez.",
      );
    } finally {
      setCreating(false);
    }
  }, []);

  const renew = useCallback(async () => {
    if (request !== null) {
      await submit(request);
    }
  }, [request, submit]);

  let phase: RegistrationPhase = "idle";
  if (creating) {
    phase = "creating";
  } else if (registration !== null) {
    phase = connected ? "connected" : expired ? "expired" : "waiting";
  }

  return {
    phase,
    registration,
    clusterName: connected ? (watch.data?.clusterName ?? null) : null,
    error,
    submit,
    renew,
  };
}
