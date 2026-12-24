"use client";

import type { MessageKey } from "@/i18n";
import { useCallback, useEffect, useState } from "react";
import {
  NO_PROGRESS,
  type Cluster,
  type ClusterRegistration,
  type ClusterRegistrationRequest,
  type RegistrationPhase,
  type RegistrationProgress,
} from "@/models";
import { createRegistration, getClusters } from "@/services/clusters.service";
import { ForbiddenError } from "@/services/http";
import { usePolling } from "./use-polling";

// Période d'actualisation pendant l'attente de l'agent : assez courte pour un retour rapide à l'écran.
export const REGISTRATION_POLL_INTERVAL_MS = 3_000;

// Avancement d'un cluster enregistré, d'après son entrée dans GET /api/clusters (absente : jeton pas encore utilisé).
// Pourquoi « connecté » reste acquis quand l'agent devient injoignable : l'étape a eu lieu, l'écran signale la panne à part.
export function progressOf(cluster: Cluster | undefined): RegistrationProgress {
  if (cluster === undefined) {
    return NO_PROGRESS;
  }
  const seen = cluster.status !== "pending";
  return {
    tokenUsed: true,
    agentConnected: seen,
    inventoryReceived:
      seen && (cluster.nodes.length > 0 || cluster.kubeVersion !== ""),
    unreachable: cluster.status === "unreachable",
  };
}

// Suit le cluster qui vient d'être enregistré, par son nom dans GET /api/clusters (#95).
// Pourquoi pas /api/setup : il dit si un cluster quelconque est connecté ; depuis la configuration, un cluster
// déjà connecté ferait annoncer le nouveau comme connecté avant même l'installation de son agent.
// Pourquoi seulement les entrées avec un id : pour le superadmin, la liste commence par le cluster qui héberge la
// console (sans id ni état) ; un cluster nommé comme lui serait annoncé connecté avant l'installation de son agent.
export function findRegistered(
  clusters: Cluster[],
  name: string,
): Cluster | undefined {
  return clusters.find(
    (cluster) => Boolean(cluster.id) && cluster.name === name,
  );
}

async function loadProgress(name: string): Promise<RegistrationProgress> {
  return progressOf(findRegistered(await getClusters(), name));
}

export interface RegistrationState {
  phase: RegistrationPhase;
  registration: ClusterRegistration | null;
  progress: RegistrationProgress;
  // Nom du cluster une fois son premier inventaire reçu, sinon null.
  clusterName: string | null;
  error: MessageKey | null;
  // Vrai quand la dernière lecture de l'avancement a échoué (API injoignable).
  watchFailed: boolean;
  submit: (request: ClusterRegistrationRequest) => Promise<void>;
  renew: () => Promise<void>;
  // Relit l'avancement tout de suite (bouton « Vérifier à nouveau »).
  recheck: () => void;
}

// Gère une commande d'installation d'agent : création, suivi de l'agent étape par étape, expiration et renouvellement.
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
  const [error, setError] = useState<MessageKey | null>(null);
  // Horloge de l'écran : mise à jour à l'échéance du jeton, pour passer en « expiré » sans attendre une actualisation.
  const [now, setNow] = useState(() => Date.now());

  // Jeton déjà échangé par l'agent : une fois vrai, il le reste jusqu'à la prochaine commande.
  const [tokenUsed, setTokenUsed] = useState(false);

  const watchedName = request?.name.trim() ?? "";
  const tokenDue =
    registration !== null && now >= registration.expiresAt.getTime();
  const expired = tokenDue && !tokenUsed;
  const watch = usePolling(
    async () => {
      const next = await loadProgress(watchedName);
      if (next.tokenUsed) setTokenUsed(true);
      return next;
    },
    {
      intervalMs: REGISTRATION_POLL_INTERVAL_MS,
      key: registration?.registrationId ?? "",
      // Pourquoi couper à l'échéance seulement avant l'échange : un jeton périmé ne peut plus aboutir,
      // mais un jeton déjà utilisé a fait son office, le suivi de l'agent continue.
      enabled: registration !== null && !expired,
    },
  );

  const progress =
    registration === null ? NO_PROGRESS : (watch.data ?? NO_PROGRESS);
  const connected = registration !== null && progress.inventoryReceived;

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
    setTokenUsed(false);
    setError(null);
    setCreating(true);
    try {
      const created = await createRegistration(next);
      setNow(Date.now());
      setRegistration(created);
    } catch (cause) {
      setError(
        cause instanceof ForbiddenError
          ? "registration.errors.forbidden"
          : "registration.errors.failed",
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
    progress,
    clusterName: connected ? watchedName : null,
    error,
    watchFailed: registration !== null && watch.error !== null,
    submit,
    renew,
    recheck: watch.refresh,
  };
}
