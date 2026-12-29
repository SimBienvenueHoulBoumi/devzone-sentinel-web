import type { StatusLevel } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import {
  AUTOMATIC_AUTHOR,
  type RepairMode,
  type RepairProblem,
} from "@/models/repairs";

// Libellés des valeurs du contrat ; une valeur inconnue (console plus récente) n'a pas de libellé et l'appelant
// affiche alors le texte de repli.
const CAUSES: Partial<Record<string, MessageKey>> = {
  crash: "health.causes.crash",
  not_ready: "health.causes.not_ready",
  image_missing: "health.causes.image_missing",
  out_of_memory: "health.causes.out_of_memory",
  out_of_sync: "health.causes.out_of_sync",
  disk_full: "health.causes.disk_full",
};

const ACTIONS: Partial<Record<string, MessageKey>> = {
  Restart: "health.actions.Restart",
  Resync: "health.actions.Resync",
  Rollback: "health.actions.Rollback",
  SetMemory: "health.actions.SetMemory",
  GiveUp: "health.actions.GiveUp",
};

const EFFECTS: Partial<Record<string, MessageKey>> = {
  Restart: "health.effects.Restart",
  Resync: "health.effects.Resync",
  Rollback: "health.effects.Rollback",
  SetMemory: "health.effects.SetMemory",
};

const UNAVAILABLE: Partial<Record<string, MessageKey>> = {
  agent_disconnected: "health.unavailable.agent_disconnected",
  agent_not_allowed: "health.unavailable.agent_not_allowed",
  agent_too_old: "health.unavailable.agent_too_old",
  not_installed_by_devzone: "health.unavailable.not_installed_by_devzone",
  no_previous_version: "health.unavailable.no_previous_version",
  no_memory_limit: "health.unavailable.no_memory_limit",
  limit_reached: "health.unavailable.limit_reached",
};

// Raison d'un refus, traduite si son code est connu (« repair unavailable: limit_reached »).
export const refusalReason = (reason: string): MessageKey | undefined =>
  UNAVAILABLE[reason.slice(reason.lastIndexOf(":") + 1).trim()];

const HELD: Partial<Record<string, MessageKey>> = {
  general_failure: "health.held.general_failure",
  identity_down: "health.held.identity_down",
};

export const causeLabel = (cause: string): MessageKey =>
  CAUSES[cause] ?? "health.causes.unknown";

export const actionLabel = (action: string): MessageKey =>
  ACTIONS[action] ?? "health.actions.unknown";

export const actionEffect = (action: string): MessageKey =>
  EFFECTS[action] ?? "health.effects.unknown";

// Nom affiché d'une cible : « namespace/nom », ou le nom seul pour un module ou un nœud.
export function targetName(problem: { namespace?: string; name: string }) {
  return problem.namespace
    ? `${problem.namespace}/${problem.name}`
    : problem.name;
}

// Où en est un incident : gravité, titre, et précision facultative.
export interface Progress {
  level: StatusLevel;
  labelKey: MessageKey;
  detailKey?: MessageKey;
}

const ATTEMPTS: Partial<Record<string, Progress>> = {
  running: { level: "info", labelKey: "health.progress.running" },
  repaired: { level: "ok", labelKey: "health.progress.repaired" },
  not_repaired: { level: "critical", labelKey: "health.progress.not_repaired" },
  refused: { level: "warning", labelKey: "health.progress.refused" },
};

// L'ordre compte : ce qui se passe réellement d'abord, puis ce qui empêche d'agir, enfin ce qui va se passer.
export function problemProgress(
  problem: RepairProblem,
  mode: RepairMode,
): Progress {
  if (problem.attempt?.state === "running") {
    return ATTEMPTS.running!;
  }
  if (problem.recovering) {
    return { level: "ok", labelKey: "health.progress.recovering" };
  }
  if (problem.attempt) {
    const known = ATTEMPTS[problem.attempt.state];
    return known
      ? { ...known, detailKey: refusalReason(problem.attempt.reason ?? "") }
      : { level: "unknown", labelKey: "tone.unknown" };
  }
  if (!problem.action || problem.decision === "alert_only") {
    return {
      level: "warning",
      labelKey: "health.progress.alert_only",
      // Le kubelet supprime déjà les images inutilisées : dire ce qu'il reste à faire.
      detailKey:
        problem.cause === "disk_full" ? "health.manual.disk_full" : undefined,
    };
  }
  if (problem.unavailable) {
    return {
      level: "warning",
      labelKey: "health.progress.unavailable",
      detailKey:
        UNAVAILABLE[problem.unavailable] ?? "health.unavailable.unknown",
    };
  }
  if (mode === "off") {
    return { level: "unknown", labelKey: "health.progress.off" };
  }
  if (problem.decision === "approval") {
    return { level: "warning", labelKey: "health.progress.approval" };
  }
  if (problem.held) {
    return {
      level: "warning",
      labelKey: "health.progress.held",
      detailKey: HELD[problem.held],
    };
  }
  return mode === "active"
    ? { level: "info", labelKey: "health.progress.automatic" }
    : { level: "info", labelKey: "health.progress.simulation" };
}

// Vrai si l'administrateur peut lancer l'action maintenant. L'API accepte une seule action à la main par incident,
// y compris après une action automatique sans effet.
export function canApply(problem: RepairProblem, mode: RepairMode): boolean {
  return (
    mode !== "off" &&
    problem.action !== undefined &&
    problem.decision !== "alert_only" &&
    !problem.unavailable &&
    !problem.recovering &&
    (problem.attempt === undefined ||
      (problem.attempt.state !== "running" &&
        problem.attempt.author === AUTOMATIC_AUTHOR))
  );
}

// Résultat d'une entrée de l'historique : « code » ou « code: précision ».
const RESULTS: Partial<Record<string, [StatusLevel, MessageKey]>> = {
  ok: ["info", "health.results.started"],
  "dry-run": ["info", "health.results.simulated"],
  repaired: ["ok", "health.results.repaired"],
  not_repaired: ["critical", "health.results.not_repaired"],
  refused: ["warning", "health.results.refused"],
  deleted: ["unknown", "health.results.deleted"],
  abandoned: ["warning", "health.results.abandoned"],
  error: ["critical", "health.results.error"],
};

export function historyResult(result: string): {
  level: StatusLevel;
  labelKey: MessageKey;
  detail: string;
} {
  const separator = result.indexOf(":");
  const code = separator < 0 ? result : result.slice(0, separator);
  const detail = separator < 0 ? "" : result.slice(separator + 1).trim();
  const known = RESULTS[code];
  return known
    ? { level: known[0], labelKey: known[1], detail }
    : { level: "unknown", labelKey: "tone.unknown", detail: result };
}
