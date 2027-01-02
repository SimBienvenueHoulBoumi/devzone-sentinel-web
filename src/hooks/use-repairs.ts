"use client";

import { useState } from "react";
import type { MessageKey } from "@/i18n";
import type { RepairMode, RepairsStatus } from "@/models/repairs";
import { ApiError, ForbiddenError, NotFoundError } from "@/services/http";
import {
  applyRepair,
  getRepairs,
  setRepairMode,
} from "@/services/repairs.service";
import { useClusterScope } from "./cluster-scope";
import { usePolling } from "./use-polling";

// Relecture des incidents : assez fréquente pour suivre une réparation ; un événement du flux la déclenche aussi.
export const REPAIRS_REFRESH_INTERVAL_MS = 5_000;

// Refus de l'API, traduits ; tout autre échec a un message général.
const REFUSALS: Partial<Record<string, MessageKey>> = {
  expired: "health.errors.expired",
  already_applied: "health.errors.already_applied",
  repairs_off: "health.errors.repairs_off",
  alert_only: "health.errors.alert_only",
  busy: "health.errors.busy",
  agent_disconnected: "health.unavailable.agent_disconnected",
  agent_not_allowed: "health.unavailable.agent_not_allowed",
  agent_too_old: "health.unavailable.agent_too_old",
  not_installed_by_devzone: "health.unavailable.not_installed_by_devzone",
  no_previous_version: "health.unavailable.no_previous_version",
  no_memory_limit: "health.unavailable.no_memory_limit",
  limit_reached: "health.unavailable.limit_reached",
};

export function repairErrorMessage(error: unknown): MessageKey {
  if (error instanceof ForbiddenError) {
    return "health.errors.forbidden";
  }
  const code = error instanceof ApiError ? error.code : undefined;
  return (code && REFUSALS[code]) || "health.errors.failed";
}

// Contrôleur de la page Santé : incidents relus en continu, accord donné à une action, changement de mode.
export interface RepairsController {
  status: RepairsStatus | null;
  updatedAt: Date | null;
  failed: boolean;
  // Vrai si la console en service ne connaît pas encore les réparations (route absente).
  unsupported: boolean;
  forbidden: boolean;
  busy: boolean;
  refresh: () => Promise<void>;
  // Renvoient null si l'écriture a abouti, sinon le message à afficher.
  apply: (id: string) => Promise<MessageKey | null>;
  setMode: (mode: RepairMode) => Promise<MessageKey | null>;
}

export function useRepairs(): RepairsController {
  const { id } = useClusterScope();
  const polling = usePolling(() => getRepairs(undefined, id), {
    intervalMs: REPAIRS_REFRESH_INTERVAL_MS,
    key: id,
  });
  const [busy, setBusy] = useState(false);

  // Pourquoi relire même après un refus : il vient souvent d'un état qui a changé depuis la dernière lecture.
  async function write(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      return null;
    } catch (error) {
      return repairErrorMessage(error);
    } finally {
      setBusy(false);
      polling.refresh();
    }
  }

  return {
    status: polling.data,
    updatedAt: polling.updatedAt,
    failed: polling.error !== null,
    unsupported: polling.error instanceof NotFoundError,
    forbidden: polling.forbidden,
    busy,
    refresh: polling.refresh,
    apply: (id) => write(() => applyRepair(id)),
    setMode: (mode) => write(() => setRepairMode(mode)),
  };
}
