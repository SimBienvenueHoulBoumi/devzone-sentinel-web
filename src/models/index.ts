// Types du domaine : miroir exact du contrat JSON de l'API devzone-sentinel (camelCase).
// Les dates restent des chaînes RFC 3339 (UTC) dans ces contrats ; leur conversion est faite par les services.

// Référence d'une application au format « namespace/nom » : sujet des événements et nom de série des métriques.
// Pourquoi une seule fonction : le sujet d'un événement, la série de métriques et les filtres ne doivent jamais diverger.
export function appRef(namespace: string, name: string): string {
  return `${namespace}/${name}`;
}

// Réparations d'une seule application : règle pure, partagée par le service et le panneau de détail (un seul endroit).
export function filterHistoryForApp<
  T extends { namespace: string; name: string },
>(entries: T[], namespace: string, name: string): T[] {
  return entries.filter(
    (entry) => entry.namespace === namespace && entry.name === name,
  );
}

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

// Unité des valeurs de métriques : pourcentage pour un nœud, millicores ou octets pour un namespace ou une application.
export type MetricUnit = "percent" | "millicores" | "bytes";

// Ressource mesurée (GET /api/metrics, paramètre metric).
export type MetricName = "cpu" | "memory";

// Portée d'une mesure (GET /api/metrics, paramètre scope).
export type MetricScope = "node" | "namespace" | "app";

// Paramètres d'une requête de métriques, tels que validés par l'API.
export interface MetricsQuery {
  metric: MetricName;
  scope: MetricScope;
  // Nom de la série à garder ; pour « app », il vaut « namespace/application ».
  name?: string;
  range: MetricRange;
  step: string;
}

// Fenêtre remontant depuis maintenant (durée Go acceptée par l'API, « d » non admis).
export type MetricRange = "1h" | "6h" | "24h";

// Période proposée à l'utilisateur, avec son libellé et le pas de rééchantillonnage adapté à la fenêtre.
// Pourquoi un pas plus large sur 24 h : la courbe reste lisible et la réponse reste légère.
export interface MetricPeriod {
  range: MetricRange;
  label: string;
  step: string;
}

// Périodes proposées par la page Ressources, dans l'ordre d'affichage.
export const METRIC_PERIODS: readonly MetricPeriod[] = [
  { range: "1h", label: "1 h", step: "30s" },
  { range: "6h", label: "6 h", step: "5m" },
  { range: "24h", label: "24 h", step: "15m" },
];

// Série de mesures : labels identifient la cible, points sont des couples [unix_secondes, valeur] chronologiques.
export interface MetricSeries {
  labels: Record<string, string>;
  points: [number, number][];
}

// Réponse de GET /api/metrics : une métrique, son unité et ses séries (vide sans metrics-server).
export interface MetricsResponse {
  metric: MetricName;
  unit: MetricUnit;
  series: MetricSeries[];
}

// Genre d'événement de la plateforme (GET /api/events et flux SSE).
export type EventKind =
  | "saturation_start"
  | "saturation_end"
  | "app_unhealthy"
  | "app_recovered"
  | "repair"
  | "info";

// Gravité d'un événement : toujours affichée par un mot et une icône, jamais par la couleur seule.
export type EventSeverity = "info" | "warning" | "critical";

// Événement de la plateforme, miroir exact du contrat JSON (time reste une chaîne RFC 3339).
export interface PlatformEvent {
  id: string;
  time: string;
  source: string;
  kind: EventKind;
  severity: EventSeverity;
  subject: string;
  message: string;
}

// Événement avec sa date convertie en Date (produit par events.service) : forme consommée par l'interface.
// Pourquoi une interface séparée : même raison que SupervisedApp, le contrat PlatformEvent reste intact.
export interface PlatformEventRecord extends Omit<PlatformEvent, "time"> {
  time: Date;
}

// État du flux temps réel : en cours de connexion, connecté, ou coupé (le navigateur retente seul).
export type StreamStatus = "connecting" | "connected" | "disconnected";

// Niveau global de la plateforme, tel que calculé par le service d'état (« unknown » : état non visible).
export type PlatformLevel = "healthy" | "warning" | "critical" | "unknown";

// État global affiché par la pastille de la barre haute, avec le décompte pour le libellé.
export interface PlatformStatus {
  level: PlatformLevel;
  unhealthyCount: number;
  total: number;
}
