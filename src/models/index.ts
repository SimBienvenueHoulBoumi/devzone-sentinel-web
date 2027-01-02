import type { MessageKey } from "@/i18n";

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
  // Rôles qui ouvrent le service (un seul suffit) ; absent, il est ouvert à tout utilisateur connecté.
  roles?: string[];
  // L'appelant peut l'ouvrir ; absent d'une plateforme plus ancienne, réputé vrai.
  allowed?: boolean;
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
  // Ce que c'est pour l'utilisateur ; absent d'une plateforme plus ancienne.
  part?: AppPart;
}

// Application déployée, service installé depuis la console, ou pièce de la plateforme.
export type AppPart = "application" | "service" | "platform";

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
  // « automatic » ou le nom du membre ; absent d'une console antérieure aux réparations de la page Santé.
  author?: string;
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
// « memory_request » : mémoire déclarée (requests) ; « memory_recommended » : cible du VPA. Portées namespace et app.
export type MetricName =
  "cpu" | "memory" | "memory_request" | "memory_recommended";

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
  labelKey: MessageKey;
  step: string;
}

// Périodes proposées par la page Ressources, dans l'ordre d'affichage.
export const METRIC_PERIODS: readonly MetricPeriod[] = [
  { range: "1h", labelKey: "resources.periods.1h", step: "30s" },
  { range: "6h", labelKey: "resources.periods.6h", step: "5m" },
  { range: "24h", labelKey: "resources.periods.24h", step: "15m" },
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
  | "info"
  | "deployment"
  | "settings"
  | "cluster"
  | "node_pressure_start"
  | "node_pressure_end"
  | "oom_kill"
  | "eviction";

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

// Environnements proposés pour un cluster, dans l'ordre d'affichage (contrat de la phase 1).
export const CLUSTER_ENVIRONMENTS = ["dev", "recette", "prod"] as const;
export type ClusterEnvironment = (typeof CLUSTER_ENVIRONMENTS)[number];

// État d'un cluster : « pending » tant que l'agent ne s'est pas encore connecté.
export type ClusterStatus = "connected" | "unreachable" | "pending";

// Nœud remonté par l'agent dans le cluster, avec son état de disponibilité.
export interface ClusterNode {
  name: string;
  ready: boolean;
}

import type { ClusterBase, ClusterProfile } from "./bootstrap";

// Cluster enregistré (GET /api/clusters). Les dates restent des chaînes RFC 3339.
export interface Cluster {
  id: string;
  name: string;
  environment: ClusterEnvironment;
  status: ClusterStatus;
  // Vrai pour le cluster qui héberge la console ; absent des autres et d'une plateforme plus ancienne.
  current?: boolean;
  lastSeen: string | null;
  kubeVersion: string;
  nodes: ClusterNode[];
  // Profil détecté et état du socle (#109) : absents ou null tant que l'agent ne les a pas rapportés.
  profile?: ClusterProfile | null;
  base?: ClusterBase | null;
}

// Corps de POST /api/clusters/registrations.
export interface ClusterRegistrationRequest {
  name: string;
  environment: ClusterEnvironment;
  // Dépôt de configuration que suit Argo CD sur le cluster ; aucun identifiant ne passe par la console.
  configRepo?: ConfigRepo;
}

// Dépôt Git suivi par Argo CD (application racine) : branche et chemin facultatifs (main et . par défaut).
export interface ConfigRepo {
  url: string;
  branch?: string;
  path?: string;
  // Namespaces dont Argo CD suit aussi les Applications (dépôt qui les déclare hors d'argocd).
  appNamespaces?: string[];
  // Dépôt privé : jeton ou clé SSH, lus sur le poste ; seul le chemin du fichier entre dans la commande.
  access?: RepoAccess;
  credentialFile?: string;
  // Préfixe (propriétaire) auquel les mêmes identifiants servent aussi ; seulement avec un accès privé.
  credsPrefix?: string;
}

// Préfixe du propriétaire d'un dépôt : https://hôte/propriétaire/ ou utilisateur@hôte:propriétaire/ ;
// null si l'adresse n'a pas de segment propriétaire distinct du dépôt.
export function ownerPrefix(rawUrl: string): string | null {
  const url = rawUrl.trim();
  const scp = /^([A-Za-z0-9._-]+@[A-Za-z0-9.-]+:)([A-Za-z0-9._~-]+)\/[^/]/.exec(
    url,
  );
  if (scp) {
    return `${scp[1]}${scp[2]}/`;
  }
  try {
    const parsed = new URL(url);
    const owner = parsed.pathname.split("/").filter(Boolean);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "ssh:") ||
      owner.length < 2
    ) {
      return null;
    }
    // Le préfixe doit précéder l'adresse telle quelle : l'utilisateur (git@) est gardé.
    const user = parsed.username ? `${parsed.username}@` : "";
    return `${parsed.protocol}//${user}${parsed.host}/${owner[0]}/`;
  } catch {
    return null;
  }
}

// Accès à un dépôt privé ; absent pour un dépôt public.
export const REPO_ACCESSES = ["token", "ssh"] as const;
export type RepoAccess = (typeof REPO_ACCESSES)[number];

// Fichiers proposés par défaut sur le poste de l'utilisateur, selon l'accès choisi.
export const DEFAULT_CREDENTIAL_FILES: Readonly<Record<RepoAccess, string>> = {
  token: "~/.devzone/config-repo-token",
  ssh: "~/.ssh/id_ed25519",
};

// Même borne que l'API et devzonectl.
export const MAX_APP_NAMESPACES = 10;

// Réponse 201 de POST /api/clusters/registrations : le jeton n'est montré qu'une seule fois.
export interface ClusterRegistrationResponse {
  registrationId: string;
  token: string;
  expiresAt: string;
  command: string;
}

// Enregistrement avec son échéance convertie en Date (produit par clusters.service).
export interface ClusterRegistration extends Omit<
  ClusterRegistrationResponse,
  "expiresAt"
> {
  expiresAt: Date;
}

// Réponse de GET /api/setup : vrai dès qu'au moins un cluster est connecté.
export interface SetupStatus {
  clusterConnected: boolean;
  // Vrai quand le socle d'un cluster connecté est installé : la console ne s'ouvre qu'alors.
  baseReady: boolean;
}

// Longueur maximale du nom d'un cluster : il sert d'étiquette dans la commande d'installation.
export const CLUSTER_NAME_MAX_LENGTH = 63;

// Minuscules, chiffres et tirets, sans tiret en tête ni en queue (forme d'une étiquette DNS).
const CLUSTER_NAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

// Erreurs de saisie par champ ; un champ absent est valide.
// Valeurs : clés des messages dans les dictionnaires, traduites à l'affichage.
export type RegistrationErrors = Partial<
  Record<
    | "name"
    | "environment"
    | "repoUrl"
    | "repoBranch"
    | "repoPath"
    | "repoNamespaces"
    | "repoCredentialFile",
    MessageKey
  >
>;

// Règles du dépôt de configuration, identiques à celles de l'API et de devzonectl : la commande générée doit
// être acceptée telle quelle. Caractères sûrs dans une commande shell copiée, sans guillemet ni espace.
const REPO_URL_CHARS = /^[A-Za-z0-9._~:/@%+-]{1,512}$/;
const REPO_SCP_LIKE = /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+:[A-Za-z0-9._/~-]+$/;
const REPO_BRANCH = /^[A-Za-z0-9._/-]{1,255}$/;
const REPO_PATH = /^[A-Za-z0-9._/-]{1,255}$/;
const NAMESPACE = /^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/;
// Chemin sur le poste : ~ accepté (développé par le shell), rien d'autre à interpréter.
const CREDENTIAL_FILE = /^~?[A-Za-z0-9._/-]{1,255}$/;

// Découpe la saisie « a, b » en noms de namespaces (vides ignorés).
export function parseNamespaces(raw: string): string[] {
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

function validNamespaces(namespaces: string[]): boolean {
  return (
    namespaces.length <= MAX_APP_NAMESPACES &&
    new Set(namespaces).size === namespaces.length &&
    namespaces.every((ns) => NAMESPACE.test(ns) && ns !== "argocd")
  );
}

// URL acceptée : https://hôte/chemin, ssh://hôte/chemin ou utilisateur@hôte:chemin.
export function validRepoUrl(raw: string): boolean {
  if (!REPO_URL_CHARS.test(raw)) {
    return false;
  }
  if (REPO_SCP_LIKE.test(raw)) {
    return true;
  }
  try {
    const url = new URL(raw);
    return (
      (url.protocol === "https:" || url.protocol === "ssh:") &&
      url.host !== "" &&
      url.pathname !== "" &&
      url.pathname !== "/"
    );
  } catch {
    return false;
  }
}

// Chemin relatif qui reste dans le dépôt (aucun segment .. qui en sortirait).
function validRepoPath(raw: string): boolean {
  if (!REPO_PATH.test(raw) || raw.startsWith("/")) {
    return false;
  }
  let depth = 0;
  for (const part of raw.split("/")) {
    if (part === "..") {
      depth -= 1;
    } else if (part !== "" && part !== ".") {
      depth += 1;
    }
    if (depth < 0) {
      return false;
    }
  }
  return true;
}

// Règle de saisie du formulaire d'enregistrement (pure : testable sans rendu).
// Pourquoi ici et non dans un composant : les composants n'ont pas de logique métier.
export function validateRegistration(
  input: ClusterRegistrationRequest,
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const name = input.name.trim();
  if (name === "") {
    errors.name = "registration.errors.nameRequired";
  } else if (
    name.length > CLUSTER_NAME_MAX_LENGTH ||
    !CLUSTER_NAME_PATTERN.test(name)
  ) {
    errors.name = "registration.errors.nameFormat";
  }
  if (!CLUSTER_ENVIRONMENTS.includes(input.environment)) {
    errors.environment = "registration.errors.environmentRequired";
  }
  const repo = input.configRepo;
  const url = repo?.url.trim() ?? "";
  if (url === "") {
    errors.repoUrl = "registration.errors.repoUrlRequired";
  } else if (!validRepoUrl(url)) {
    errors.repoUrl = "registration.errors.repoUrlFormat";
  }
  const branch = repo?.branch?.trim() ?? "";
  if (branch !== "" && (!REPO_BRANCH.test(branch) || branch.includes(".."))) {
    errors.repoBranch = "registration.errors.repoBranchFormat";
  }
  const path = repo?.path?.trim() ?? "";
  if (path !== "" && !validRepoPath(path)) {
    errors.repoPath = "registration.errors.repoPathFormat";
  }
  if (!validNamespaces(repo?.appNamespaces ?? [])) {
    errors.repoNamespaces = "registration.errors.repoNamespacesFormat";
  }
  const file = repo?.credentialFile?.trim() ?? "";
  if (repo?.access && (!CREDENTIAL_FILE.test(file) || file.includes(".."))) {
    errors.repoCredentialFile = "registration.errors.repoCredentialFileFormat";
  }
  return errors;
}

// Étapes de l'enregistrement d'un cluster : saisie, création, attente de l'agent, connecté, ou jeton expiré.
// Dans models : l'écran (components) doit pouvoir la lire sans importer le hook qui la produit.
export type RegistrationPhase =
  "idle" | "creating" | "waiting" | "connected" | "expired";

// Avancement de l'agent d'un cluster en cours d'enregistrement, lu dans GET /api/clusters (#102).
// - tokenUsed : le cluster figure dans la liste (l'agent a échangé le jeton à usage unique) ;
// - agentConnected : l'agent a envoyé un premier message de vie ;
// - inventoryReceived : nœuds ou version de Kubernetes remontés, la console peut s'ouvrir ;
// - unreachable : l'agent ne répond plus après s'être connecté.
export interface RegistrationProgress {
  tokenUsed: boolean;
  agentConnected: boolean;
  inventoryReceived: boolean;
  unreachable: boolean;
}

// Avancement de départ : rien n'est encore arrivé.
export const NO_PROGRESS: RegistrationProgress = {
  tokenUsed: false,
  agentConnected: false,
  inventoryReceived: false,
  unreachable: false,
};

export * from "./audit";
export * from "./bootstrap";
export * from "./base-services";
export * from "./access";
export * from "./members";
