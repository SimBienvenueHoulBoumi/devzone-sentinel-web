import type {
  BaseModule,
  BootstrapOptions,
  BootstrapRequestInfo,
  ClusterBase,
  ClusterBootstrap,
  ClusterProfile,
} from "@/models";
import { SYNC_EXTERNAL } from "@/models";
import {
  baseBudget,
  ISSUER_MODULE,
  needsIssuer,
  sharingModules,
  withDependencies,
} from "./base-plan";

// Service installable : ce qu'il ajoute au cluster, et s'il tient dans sa mémoire.
export interface ServiceOffer {
  module: BaseModule;
  // Modules installés avec lui parce qu'ils manquent.
  added: BaseModule[];
  // Mémoire du service et de ce qu'il ajoute.
  memoryBytes: number;
  // Mémoire qui manque au cluster ; 0 si le service tient.
  missingBytes: number;
}

// Modules installés, connus du catalogue, avec leurs dépendances : la plateforme refuse une demande incomplète.
function installedModules(
  catalog: BaseModule[],
  base: ClusterBase,
): Set<string> {
  let selected = new Set<string>();
  for (const { name } of base.modules) {
    if (catalog.some((entry) => entry.name === name)) {
      selected = withDependencies(name, catalog, selected);
    }
  }
  return selected;
}

// Services proposés et pas encore installés.
export function serviceOffers(
  { catalog, argocdMemoryBytes }: ClusterBootstrap,
  base: ClusterBase,
  profile: ClusterProfile,
): ServiceOffer[] {
  const present = new Set(base.modules.map((entry) => entry.name));
  const installed = installedModules(catalog, base);
  const offered = catalog.filter(
    (entry) => entry.offered && !present.has(entry.name),
  );
  return offered.map((module) => {
    const wanted = withDependencies(module.name, catalog, installed);
    const fresh = catalog.filter(
      (entry) => wanted.has(entry.name) && !present.has(entry.name),
    );
    const { neededBytes, availableBytes } = baseBudget(
      catalog,
      argocdMemoryBytes,
      wanted,
      profile,
      sharingModules(catalog, base),
    );
    return {
      module,
      added: fresh.filter((entry) => entry !== module),
      memoryBytes: fresh.reduce((sum, entry) => sum + entry.memoryBytes, 0),
      missingBytes: Math.max(0, neededBytes - availableBytes),
    };
  });
}

// Domaine et émetteur en place : ceux de la dernière demande, sinon déduits des adresses des modules.
// Pourquoi déduire : la console oublie la dernière demande en redémarrant, et une demande sans émetteur retirerait
// leurs certificats aux modules installés. L'agent ne rapporte que des adresses https : elles prouvent l'émetteur.
export function currentOptions(
  request: BootstrapRequestInfo | null,
  base: ClusterBase,
): BootstrapOptions {
  // Une demande refusée n'a rien changé : son domaine n'est pas celui de la plateforme.
  const refused = request?.answered && !request.accepted;
  if (
    request?.domain &&
    !refused &&
    request.domain === (base.domain ?? request.domain)
  ) {
    return { domain: request.domain, issuer: request.issuer };
  }
  for (const { name, url } of base.modules) {
    const host = url && URL.canParse(url) ? new URL(url).hostname : "";
    if (host.startsWith(`${name}.`)) {
      const ownIssuer = base.modules.some(
        (entry) =>
          entry.name === ISSUER_MODULE &&
          entry.sync !== undefined &&
          entry.sync !== SYNC_EXTERNAL,
      );
      return {
        domain: host.slice(name.length + 1),
        issuer: ownIssuer ? "selfsigned" : undefined,
      };
    }
  }
  return base.domain ? { domain: base.domain } : {};
}

// Demande complète pour ajouter un service : ce qui est installé, le service, ses dépendances, et les options en place.
export function installRequest(
  module: string,
  { catalog, request }: ClusterBootstrap,
  base: ClusterBase,
): { modules: string[]; options: BootstrapOptions } {
  const wanted = withDependencies(
    module,
    catalog,
    installedModules(catalog, base),
  );
  const { domain, issuer } = currentOptions(request, base);
  return {
    modules: catalog
      .filter((entry) => wanted.has(entry.name))
      .map((entry) => entry.name),
    options: {
      domain,
      // Un module installé peut exiger l'émetteur (sso) : la demande serait refusée sans lui.
      issuer:
        wanted.has(ISSUER_MODULE) && needsIssuer(catalog, wanted)
          ? "selfsigned"
          : issuer,
    },
  };
}
