// Contrat de GET /api/repairs (docs/api.md de devzone-sentinel). Une valeur inconnue (console plus récente) reste
// lisible : l'affichage a un libellé de repli pour chacune.

// off : aucune action, même demandée à la main ; dry-run : rien d'automatique ; active : la plateforme répare seule.
export type RepairMode = "off" | "dry-run" | "active";

export type RepairCause =
  | "crash"
  | "not_ready"
  | "image_missing"
  | "out_of_memory"
  | "out_of_sync"
  | "disk_full";

export type RepairAction =
  "Restart" | "Resync" | "Rollback" | "SetMemory" | "CleanImages";

export type RepairAttemptState =
  "running" | "repaired" | "not_repaired" | "refused";

// Action lancée pour un incident ; author vaut « automatic » ou le nom du membre qui l'a acceptée.
export interface RepairAttempt {
  action: RepairAction;
  author: string;
  at: string;
  state: RepairAttemptState;
  reason?: string;
}

// Incident en cours : une cible en panne, sa cause et l'action qui y répond.
export interface RepairProblem {
  id: string;
  kind: string;
  namespace?: string;
  name: string;
  cause: RepairCause;
  reason: string;
  startedAt: string;
  recovering: boolean;
  // Absente quand seule l'alerte est possible.
  action?: RepairAction;
  decision: "automatic" | "approval" | "alert_only";
  held?: string;
  unavailable?: string;
  attempt?: RepairAttempt;
}

export interface RepairsStatus {
  mode: RepairMode;
  agentConnected: boolean;
  generalFailure: { reason: string; detail: string; since: string } | null;
  problems: RepairProblem[];
}

// Auteur d'une action décidée par la plateforme.
export const AUTOMATIC_AUTHOR = "automatic";
