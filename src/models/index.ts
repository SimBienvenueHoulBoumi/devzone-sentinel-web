// Types du domaine : miroir exact du contrat JSON de l'API devzone-sentinel (camelCase).
// Les dates restent des chaînes RFC 3339 (UTC) ; elles ne sont converties nulle part ici.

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

// Niveau global de la plateforme, tel que calculé par le service d'état (« unknown » : état non visible).
export type PlatformLevel = "healthy" | "warning" | "critical" | "unknown";

// État global affiché par la pastille de la barre haute, avec le décompte pour le libellé.
export interface PlatformStatus {
  level: PlatformLevel;
  unhealthyCount: number;
  total: number;
}
