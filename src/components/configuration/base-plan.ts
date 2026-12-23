import type { MessageKey, Translator } from "@/i18n";
import type {
  BaseModule,
  BaseModuleStatus,
  ClusterBase,
  ClusterProfile,
} from "@/models";

// Commande d'accord, lancée par le propriétaire du cluster depuis une machine qui y a accès.
export const ALLOW_BOOTSTRAP_COMMAND = "devzonectl agent allow-bootstrap";

// Description de chaque module connu ; un module inconnu de la console s'affiche sans description.
export const MODULE_DESCRIPTIONS: Readonly<Record<string, MessageKey>> = {
  traefik: "base.modules.traefik",
  "cert-manager": "base.modules.cert-manager",
  "cloudnative-pg": "base.modules.cloudnative-pg",
  kyverno: "base.modules.kyverno",
  harbor: "base.modules.harbor",
};

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

// Budget mémoire d'un choix de modules : Argo CD est toujours compté, il porte les modules.
export interface BaseBudget {
  neededBytes: number;
  availableBytes: number;
  fits: boolean;
}

// Calcule la mémoire demandée par Argo CD et les modules choisis, face à la mémoire allouable du cluster.
export function baseBudget(
  catalog: BaseModule[],
  argocdMemoryBytes: number,
  selected: ReadonlySet<string>,
  profile: ClusterProfile,
): BaseBudget {
  const neededBytes = catalog
    .filter((entry) => selected.has(entry.name))
    .reduce((total, entry) => total + entry.memoryBytes, argocdMemoryBytes);
  const availableBytes = profile.allocatable.memoryBytes;
  return { neededBytes, availableBytes, fits: neededBytes <= availableBytes };
}

// Vrai si le module peut être coché sans dépasser la mémoire allouable ; un module coché reste décochable.
export function canSelect(
  entry: BaseModule,
  catalog: BaseModule[],
  argocdMemoryBytes: number,
  selected: ReadonlySet<string>,
  profile: ClusterProfile,
): boolean {
  if (selected.has(entry.name)) {
    return true;
  }
  const next = new Set(selected).add(entry.name);
  return baseBudget(catalog, argocdMemoryBytes, next, profile).fits;
}

// Mémoire lisible : en Gio au-delà de 1 Gio, sinon en Mio, au format de la langue de la page.
export function formatMemory(
  bytes: number,
  tag: string,
  t: Translator["t"],
): string {
  const number = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  return bytes >= GIB
    ? t("base.units.gib", { value: number.format(bytes / GIB) })
    : t("base.units.mib", { value: number.format(Math.round(bytes / MIB)) });
}

// Avancement d'un module tel que la console le montre.
export type ModuleProgress = "waiting" | "syncing" | "healthy" | "degraded";

// Traduit la synchronisation et la santé Argo CD d'un module en avancement.
// Pourquoi « waiting » sans statut : l'Application n'existe pas encore, Argo CD n'a rien à rapporter.
export function moduleProgress(
  status: BaseModuleStatus | undefined,
): ModuleProgress {
  if (!status || (!status.sync && !status.health)) {
    return "waiting";
  }
  if (status.health === "Degraded" || status.health === "Missing") {
    return "degraded";
  }
  if (status.health === "Healthy" && status.sync === "Synced") {
    return "healthy";
  }
  return "syncing";
}

// Étape du socle sur le cluster : accord absent, prêt à installer, installation en cours, terminé ou échoué.
export type BaseStage = "notAllowed" | "ready" | "running" | "done" | "failed";

// Déduit l'étape du socle de son état rapporté par l'agent.
export function baseStage(base: ClusterBase | null | undefined): BaseStage {
  if (!base || !base.allowed) {
    return "notAllowed";
  }
  switch (base.phase) {
    case "installing":
    case "applying":
      return "running";
    case "done":
      return "done";
    case "failed":
      return "failed";
    default:
      return "ready";
  }
}

// Vrai tant qu'une installation est en cours sur l'un des clusters : la liste se rafraîchit alors plus souvent.
export function anyBaseRunning(
  clusters: { base?: ClusterBase | null }[] | undefined,
): boolean {
  return (clusters ?? []).some(
    (cluster) => baseStage(cluster.base) === "running",
  );
}
