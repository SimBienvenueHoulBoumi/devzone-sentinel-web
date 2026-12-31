import type { MessageKey, Translator } from "@/i18n";
import type { StatusLevel } from "@/components/ui/tones";
import {
  moduleProgress,
  type BaseModule,
  type ClusterBase,
  type ClusterProfile,
  type ModuleProgress,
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
  zitadel: "base.modules.zitadel",
  nexus: "base.modules.nexus",
  monitoring: "base.modules.monitoring",
  gitlab: "base.modules.gitlab",
  "devzone-org-operator": "base.modules.devzone-org-operator",
  sso: "base.modules.sso",
};

// Commandes qui lisent les accès d'administration générés dans le cluster ; la plateforme ne les voit jamais.
export const ADMIN_SECRET_COMMANDS: Readonly<Record<string, string>> = {
  zitadel: "kubectl -n zitadel get secret zitadel-admin -o yaml",
  nexus: "kubectl -n nexus get secret nexus-root -o yaml",
  monitoring: "kubectl -n monitoring get secret grafana-admin -o yaml",
  gitlab: "kubectl -n gitlab get secret gitlab-root -o yaml",
};

// Modules connus mais retirés de l'offre : on ne les propose plus, on montre et on désinstalle ceux déjà en place.
// Pourquoi Harbor : installé, il garde le mot de passe public de son éditeur et n'a ni adresse ni connexion unique.
export const WITHDRAWN_MODULES: ReadonlySet<string> = new Set(["harbor"]);

// Domaine d'exemple de l'aide du champ, tant que rien n'est saisi (nom réservé à la documentation).
export const DOMAIN_EXAMPLE = "devzone.example.org";

// Module dont dépend le certificat autosigné.
export const ISSUER_MODULE = "cert-manager";

// Nom DNS en minuscules, deux étiquettes au moins, comme le vérifie la plateforme.
const DOMAIN_RE =
  /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

// Vrai si le domaine est un nom DNS accepté par la plateforme.
export function isValidDomain(domain: string): boolean {
  return DOMAIN_RE.test(domain);
}

// Ajoute le module et, récursivement, ses dépendances.
export function withDependencies(
  name: string,
  catalog: BaseModule[],
  selected: ReadonlySet<string>,
): Set<string> {
  const next = new Set(selected);
  const pending = [name];
  while (pending.length > 0) {
    const current = pending.pop() as string;
    if (next.has(current) && current !== name) {
      continue;
    }
    next.add(current);
    const entry = catalog.find((item) => item.name === current);
    for (const dep of entry?.requires ?? []) {
      if (!next.has(dep)) {
        pending.push(dep);
      }
    }
  }
  return next;
}

// Retire le module et, récursivement, les modules qui en dépendent.
export function withoutDependents(
  name: string,
  catalog: BaseModule[],
  selected: ReadonlySet<string>,
): Set<string> {
  const next = new Set(selected);
  const pending = [name];
  while (pending.length > 0) {
    const current = pending.pop() as string;
    next.delete(current);
    for (const entry of catalog) {
      if (next.has(entry.name) && entry.requires?.includes(current)) {
        pending.push(entry.name);
      }
    }
  }
  return next;
}

// Vrai si l'un des modules choisis publie une adresse sous un domaine.
export function needsDomain(
  catalog: BaseModule[],
  selected: ReadonlySet<string>,
): boolean {
  return catalog.some((entry) => selected.has(entry.name) && entry.needsDomain);
}

// Vrai si l'un des modules choisis exige les certificats autosignés.
export function needsIssuer(
  catalog: BaseModule[],
  selected: ReadonlySet<string>,
): boolean {
  return catalog.some((entry) => selected.has(entry.name) && entry.needsIssuer);
}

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

// Vrai si le module, avec ses dépendances, peut être coché sans dépasser la mémoire allouable ;
// un module coché reste décochable.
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
  const next = withDependencies(entry.name, catalog, selected);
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

export { moduleProgress, type ModuleProgress };

// Avancement d'un module : pastille et libellé, communs au tiroir du cluster et à la page Services.
export const MODULE_PROGRESS_VIEW: Record<
  ModuleProgress,
  { level: StatusLevel; key: MessageKey }
> = {
  waiting: { level: "unknown", key: "base.progress.waiting" },
  syncing: { level: "info", key: "base.progress.syncing" },
  healthy: { level: "ok", key: "base.progress.healthy" },
  degraded: { level: "critical", key: "base.progress.degraded" },
  asleep: { level: "unknown", key: "base.progress.asleep" },
  removing: { level: "info", key: "base.progress.removing" },
  updating: { level: "info", key: "base.progress.updating" },
};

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

// Vrai tant qu'une installation, un retrait ou une mise à jour est en cours sur l'un des clusters : la liste se rafraîchit alors plus souvent.
export function anyBaseRunning(
  clusters: { base?: ClusterBase | null }[] | undefined,
): boolean {
  return (clusters ?? []).some(
    (cluster) =>
      baseStage(cluster.base) === "running" ||
      (cluster.base?.modules ?? []).some(
        (entry) => entry.removing || moduleProgress(entry) === "updating",
      ),
  );
}
