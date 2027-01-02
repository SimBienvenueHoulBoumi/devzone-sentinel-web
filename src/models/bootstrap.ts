import type { Locale, MessageKey } from "@/i18n";
import type { MemberRole } from "./members";

// Profil du cluster détecté par l'agent à sa connexion (GET /api/clusters, champ profile).
export interface ClusterProfile {
  distribution: string;
  architectures: string[];
  allocatable: { cpuMillicores: number; memoryBytes: number };
  storageClasses: { name: string; provisioner: string; default: boolean }[];
  ingressClasses: { name: string; controller: string }[];
  tools: { argocd: boolean; certManager: boolean; traefik: boolean };
}

// Phases du bootstrap rapportées par l'agent ; absente avant toute installation.
export type BasePhase = "installing" | "applying" | "done" | "failed";

// Synchronisation et santé de l'Application Argo CD d'un module (valeurs Argo CD, ex. Synced, Healthy).
export interface BaseModuleStatus {
  name: string;
  sync?: string;
  health?: string;
  // Cause rapportée par l'agent pour un module qui n'est pas sain (texte d'Argo CD, non traduit).
  message?: string;
  // Adresse publique (https) tirée de l'Ingress du module par Argo CD ; absente sans Ingress.
  url?: string;
  // Module en veille : arrêté à la demande d'un administrateur, ses données restent.
  asleep?: boolean;
  // En veille parce qu'il ne servait pas : une visite le réveille. Absent, seul un administrateur le réveille.
  wakesOnVisit?: boolean;
  // Vrai si le module peut être mis en veille ; absent d'un agent plus ancien.
  canSleep?: boolean;
  // Mémoire utilisée, en octets, et instant depuis lequel aucune activité n'a été vue. Absents d'un agent plus ancien.
  memory?: number;
  idleSince?: string;
  // Délai sans activité avant la veille, en secondes (0 : jamais) ; absent si l'agent ne sait pas le faire.
  idleAfter?: number;
  // Vrai si personne n'a réglé ce service : il suit la gestion automatique de la mémoire.
  automatic?: boolean;
  // Mode économe choisi, et vrai si le service en a un.
  economy?: boolean;
  canEconomize?: boolean;
  // Module en cours de retrait, ou dont les données s'effacent.
  removing?: boolean;
  // Vrai si ses données peuvent être effacées avec lui ; absent d'un agent plus ancien.
  erasable?: boolean;
  // Vrai si l'agent ne peut pas remettre seul ses réglages en état ; message dit pourquoi.
  attention?: boolean;
  // Version en place, version plus récente que l'agent peut installer, et si elle corrige une faille publiée.
  // Absentes d'un agent plus ancien, et des modules dont la plateforme a besoin.
  version?: string;
  available?: string;
  // Toutes les versions essayées installables par-dessus celle en place, de la plus récente à la plus ancienne.
  choices?: string[];
  security?: boolean;
  // Version à laquelle revenir, avec les données d'alors.
  previous?: string;
  update?: ModuleUpdate;
}

// Étapes d'une mise à jour de service, puis son échec ; finie, elle n'est plus rapportée.
export type UpdateStep =
  "stopping" | "copying" | "applying" | "starting" | "failed";

// Mise à jour d'un service en cours ou en échec ; back : retour à la version précédente.
export interface ModuleUpdate {
  step: UpdateStep;
  back?: boolean;
  from?: string;
  to?: string;
  error?: string;
}

// Version demandée : la plus récente, celle d'avant, ou l'une de celles que l'agent propose (X.Y.Z).
export type VersionTarget = "new" | "previous" | (string & {});

// Synchronisation rapportée par l'agent pour un module déjà installé hors devzone (sans Application Argo CD).
export const SYNC_EXTERNAL = "External";

// Module opérationnel : sain, et synchronisé par Argo CD ou installé hors devzone.
export function isOperational(status: BaseModuleStatus): boolean {
  return (
    status.health === "Healthy" &&
    (status.sync === "Synced" || status.sync === SYNC_EXTERNAL)
  );
}

// Avancement d'un module tel que la console le montre.
export type ModuleProgress =
  | "waiting"
  | "syncing"
  | "healthy"
  | "degraded"
  | "asleep"
  | "removing"
  | "updating";

// Traduit la synchronisation et la santé Argo CD d'un module en avancement.
// Pourquoi « waiting » sans statut : l'Application n'existe pas encore, Argo CD n'a rien à rapporter.
export function moduleProgress(
  status: BaseModuleStatus | undefined,
): ModuleProgress {
  if (status?.removing) {
    return "removing";
  }
  if (status?.update && status.update.step !== "failed") {
    return "updating";
  }
  // Pourquoi d'abord : Argo CD tient pour sain un service arrêté volontairement.
  if (status?.asleep) {
    return "asleep";
  }
  if (!status || (!status.sync && !status.health)) {
    return "waiting";
  }
  if (status.health === "Degraded" || status.health === "Missing") {
    return "degraded";
  }
  if (isOperational(status)) {
    return "healthy";
  }
  return "syncing";
}

// Gestion automatique de la mémoire : au-delà de limit, en pour cent, l'agent endort plus tôt les services inutiles.
export interface MemoryPolicy {
  automatic: boolean;
  limit: number;
}

// Mémoire du cluster, en octets (absente tant qu'elle n'est pas mesurée), et sa gestion.
export interface ClusterMemory extends MemoryPolicy {
  used?: number;
  total?: number;
}

// État du socle rapporté dans chaque battement de l'agent (GET /api/clusters, champ base).
export interface ClusterBase {
  allowed: boolean;
  phase?: BasePhase;
  error?: string;
  modules: BaseModuleStatus[];
  // Description de chaque module, envoyée par l'agent.
  catalog?: BaseModule[];
  // Absente si l'agent ne sait pas gérer la mémoire.
  memory?: ClusterMemory;
  // Domaine des services en place, qui ne change plus ; absent d'un agent plus ancien ou avant la première installation.
  domain?: string;
}

// Module du catalogue fermé de la plateforme, avec la mémoire qu'il demande.
// Pourquoi tout vient de l'agent : un service ajouté à son catalogue apparaît ici sans changer la console.
export interface BaseModule {
  name: string;
  title?: Record<Locale, string>;
  about?: Record<Locale, string>;
  // Service destiné aux utilisateurs ; sinon pièce de la plateforme.
  service?: boolean;
  // Proposé à l'installation. Un service qui ne l'est plus se montre et se désinstalle là où il est en place.
  offered?: boolean;
  // Adresse interne au cluster ; absente pour un contrôleur sans point d'entrée.
  entry?: string;
  // Secret des accès d'administration (namespace/nom) ; la plateforme n'en lit jamais le contenu.
  secret?: string;
  // Rôles qui l'ouvrent.
  roles?: Pick<MemberRole, "key" | "level">[];
  namespace?: string;
  memoryBytes: number;
  // Vrai si le module rend sa mémoire quand il ne sert pas ; absent d'un agent plus ancien.
  canSleep?: boolean;
  // Modules à installer avec lui ; absent d'une plateforme antérieure aux dépendances.
  requires?: string[];
  // Vrai si le module publie une adresse sous le domaine choisi (<module>.<domaine>).
  needsDomain?: boolean;
  // Vrai si le module exige les certificats autosignés (sso vérifie Zitadel avec leur CA).
  needsIssuer?: boolean;
  // Comment une application le joint ; absent d'un service qui s'ouvre dans un navigateur, et d'un agent plus ancien.
  connection?: ServiceConnection;
}

// Accès d'une application à un service. Dans env, {host}, {port} et {password} sont à remplacer.
export interface ServiceConnection {
  host: string;
  port: number;
  // Service et port à transférer pour s'en servir depuis sa machine.
  service: string;
  localPort: number;
  username: string;
  // Clé du mot de passe dans le Secret du module.
  passwordKey: string;
  database?: string;
  env: { name: string; value: string }[];
}

// Nom d'un module tel que l'utilisateur le lit ; sa clé s'il n'est pas décrit.
export function moduleTitle(
  catalog: BaseModule[] | undefined,
  name: string,
  locale: Locale,
): string {
  return catalog?.find((entry) => entry.name === name)?.title?.[locale] ?? name;
}

// Commande qui lit les accès d'administration d'un module ; null s'il n'en a pas.
export function adminSecretCommand({ secret }: BaseModule): string | null {
  const [namespace, name] = secret?.split("/") ?? [];
  return name ? `kubectl -n ${namespace} get secret ${name} -o yaml` : null;
}

// Émetteur de certificats proposé : ClusterIssuer autosigné de cert-manager.
export type BaseIssuer = "selfsigned";

// Options d'une demande de bootstrap, signées avec la liste des modules.
export interface BootstrapOptions {
  domain?: string;
  issuer?: BaseIssuer;
}

// Refus possibles de l'agent à une demande de bootstrap.
export type BootstrapRefusal = "not_allowed" | "invalid_modules" | "busy";

// Dernière demande de bootstrap et réponse de l'agent (answered faux tant qu'il n'a pas répondu).
export interface BootstrapRequestInfo {
  modules: string[];
  domain?: string;
  issuer?: BaseIssuer;
  actor: string;
  requestedAt: string;
  answered: boolean;
  accepted: boolean;
  error?: BootstrapRefusal | "domain_locked";
}

// Refus possibles de l'agent au retrait d'un module.
export type RemovalRefusal = BootstrapRefusal | "not_erasable";

// Dernier retrait de module demandé et réponse de l'agent (mêmes refus que le bootstrap).
export interface RemovalRequestInfo {
  module: string;
  // Absent d'une plateforme antérieure à ce choix.
  eraseData?: boolean;
  actor: string;
  requestedAt: string;
  answered: boolean;
  accepted: boolean;
  error?: RemovalRefusal;
}

// Refus possibles de l'agent à une mise en veille ou un réveil.
export type StandbyRefusal = BootstrapRefusal | "not_installed" | "failed";

// Dernière mise en veille (ou dernier réveil) demandée et réponse de l'agent.
export interface StandbyRequestInfo {
  module: string;
  asleep: boolean;
  actor: string;
  requestedAt: string;
  answered: boolean;
  accepted: boolean;
  error?: StandbyRefusal;
}

// Refus possibles de l'agent à un changement de version.
export type VersionRefusal = StandbyRefusal | "asleep" | "no_version";

// Dernier changement de version demandé et réponse de l'agent.
export interface VersionRequestInfo {
  module: string;
  to: VersionTarget;
  version: string;
  actor: string;
  requestedAt: string;
  answered: boolean;
  accepted: boolean;
  error?: VersionRefusal;
}

// Un service sans réglage propre suit la gestion automatique.
export const AUTOMATIC_SETTINGS = { automatic: true } as const;

// Réglages de mémoire d'un service : choisis, ou laissés à la gestion automatique.
export type ServiceSettings =
  { idleAfter: number; economy: boolean } | typeof AUTOMATIC_SETTINGS;

// Dernier réglage demandé et réponse de l'agent : celui d'un service (module), ou la gestion automatique (memory).
export interface SettingsRequestInfo {
  module: string;
  memory?: MemoryPolicy;
  actor: string;
  requestedAt: string;
  answered: boolean;
  accepted: boolean;
  error?: StandbyRefusal;
}

// Réponse de GET /api/clusters/{id}/bootstrap.
export interface ClusterBootstrap {
  catalog: BaseModule[];
  argocdMemoryBytes: number;
  request: BootstrapRequestInfo | null;
  // Absent d'une plateforme antérieure au retrait de module.
  removal?: RemovalRequestInfo | null;
  // Absent d'une plateforme antérieure à la mise en veille.
  standby?: StandbyRequestInfo | null;
  // Absent d'une plateforme antérieure à la mise à jour des services.
  version?: VersionRequestInfo | null;
  // Absent d'une plateforme antérieure à la veille automatique.
  settings?: SettingsRequestInfo | null;
}

// État d'affichage du catalogue chargé pour le tiroir ouvert.
export type ClusterBootstrapState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; bootstrap: ClusterBootstrap }
  | { status: "error"; message: MessageKey };

// Socle prêt, même règle que GET /api/setup (baseReady) : phase done (ou absente, après un redémarrage de
// l'agent), au moins un module, et chacun opérationnel. Pourquoi tous : pas de console sur un service qui démarre.
export function isBaseReady(base: ClusterBase | null | undefined): boolean {
  if (!base || base.modules.length === 0) {
    return false;
  }
  return (
    (base.phase === "done" || base.phase === undefined) &&
    base.modules.every(isOperational)
  );
}
