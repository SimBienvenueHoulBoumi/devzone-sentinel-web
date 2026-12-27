"use client";

import { useCallback, useState } from "react";
import type { MessageKey } from "@/i18n";
import type { UpdatesStatus } from "@/models/updates";
import { ApiError } from "@/services/http";
import { applyUpdates, getUpdates } from "@/services/updates.service";
import { usePolling } from "./use-polling";

// Lecture des versions au repos : une mise à jour disponible n'a rien d'urgent.
export const UPDATES_REFRESH_INTERVAL_MS = 60_000;
// Pendant une mise à jour : assez souvent pour voir la console revenir et les versions changer.
export const UPDATES_APPLYING_INTERVAL_MS = 5_000;

// État des mises à jour pour la page Configuration.
export interface UpdatesState {
  status: UpdatesStatus | null;
  unavailable: boolean;
  applying: boolean;
  applyError: MessageKey | null;
  apply: () => Promise<boolean>;
}

function loadUpdates() {
  return getUpdates();
}

// Lit les versions et lance la mise à jour ; pendant le redémarrage, les erreurs de lecture sont attendues et
// le suivi continue jusqu'à ce que plus rien ne soit à mettre à jour.
export function useUpdates(): UpdatesState {
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<MessageKey | null>(null);
  const polling = usePolling(loadUpdates, {
    intervalMs: applying
      ? UPDATES_APPLYING_INTERVAL_MS
      : UPDATES_REFRESH_INTERVAL_MS,
  });
  if (applying && polling.data && !polling.error && !polling.data.available) {
    setApplying(false);
  }

  const apply = useCallback(async () => {
    setApplyError(null);
    try {
      await applyUpdates();
      setApplying(true);
      return true;
    } catch (error) {
      setApplyError(
        error instanceof ApiError && error.status === 409
          ? "updates.nothing"
          : "updates.failed",
      );
      return false;
    }
  }, []);

  return {
    status: polling.data,
    unavailable: polling.error !== null && polling.data === null,
    applying,
    applyError,
    apply,
  };
}

// Lecture des versions pour l'avertissement global : rare, une mise à jour disponible attend l'administrateur.
export const UPDATES_NOTICE_INTERVAL_MS = 600_000;

// Vrai si une mise à jour est disponible ; enabled faux (pas administrateur), aucun appel n'est fait.
export function useUpdateNotice(enabled: boolean): boolean {
  const polling = usePolling(loadUpdates, {
    intervalMs: UPDATES_NOTICE_INTERVAL_MS,
    enabled,
  });
  return enabled && polling.data?.available === true;
}
