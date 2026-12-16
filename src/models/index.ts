// Types du domaine : miroir exact du contrat JSON de l'API devzone-sentinel (camelCase).
// Les dates restent des chaînes RFC 3339 (UTC) dans ces contrats ; leur conversion est faite par les services.

// Droits de l'appelant, tels que renvoyés par GET /api/me.
export interface Me {
  groups: string[];
  canPortal: boolean;
  canSupervise: boolean;
}

// Lien de service découvert depuis les Ingress du cluster (GET /api/links).
export interface Link {
  name: string;
  description: string;
  group: string;
  url: string;
}

// État d'une application supervisée (GET /api/apps).
export interface AppState {
  namespace: string;
  name: string;
  kind: string;
  healthy: boolean;
  reason: string;
  since: string;
  repairsLastHour: number;
}

// Entrée de l'historique des réparations (GET /api/history).
export interface HistoryEntry {
  time: string;
  namespace: string;
  name: string;
  kind: string;
  action: string;
  reason: string;
  result: string;
  dryRun: boolean;
}

// Application supervisée, avec sa date convertie en Date : forme que l'interface consomme (produite par apps.service).
// Pourquoi une interface séparée : le contrat AppState reste celui de l'API, la conversion est une règle de service.
export interface SupervisedApp extends Omit<AppState, "since"> {
  since: Date;
}

// Entrée d'historique avec sa date convertie en Date (produite par history.service).
// Pourquoi une interface séparée : même raison que SupervisedApp, le contrat HistoryEntry reste intact.
export interface HistoryRecord extends Omit<HistoryEntry, "time"> {
  time: Date;
}

// Niveau global de la plateforme, tel que calculé par le service d'état (« unknown » : état non visible).
export type PlatformLevel = "healthy" | "warning" | "critical" | "unknown";

// État global affiché par la pastille de la barre haute, avec le décompte pour le libellé.
export interface PlatformStatus {
  level: PlatformLevel;
  unhealthyCount: number;
  total: number;
}
