import type { MessageKey } from "@/i18n";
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
  withDependencies,
} from "./base-plan";

// Services destinés aux utilisateurs, dans l'ordre proposé.
// Pourquoi pas les autres modules : techniques, ils viennent avec le service qui en a besoin.
export const OFFERED_SERVICES: readonly {
  module: string;
  nameKey: MessageKey;
  aboutKey: MessageKey;
}[] = [
  {
    module: "gitlab",
    nameKey: "offers.service.gitlab",
    aboutKey: "offers.about.gitlab",
  },
  {
    module: "nexus",
    nameKey: "offers.service.nexus",
    aboutKey: "offers.about.nexus",
  },
  {
    module: "monitoring",
    nameKey: "offers.service.monitoring",
    aboutKey: "offers.about.monitoring",
  },
];

// Service installable : ce qu'il ajoute au cluster, et s'il tient dans sa mémoire.
export interface ServiceOffer {
  module: string;
  nameKey: MessageKey;
  aboutKey: MessageKey;
  // Modules installés avec lui parce qu'ils manquent.
  added: string[];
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
  return OFFERED_SERVICES.filter(
    ({ module }) =>
      !present.has(module) && catalog.some((entry) => entry.name === module),
  ).map(({ module, nameKey, aboutKey }) => {
    const wanted = withDependencies(module, catalog, installed);
    const fresh = catalog.filter(
      (entry) => wanted.has(entry.name) && !present.has(entry.name),
    );
    const { neededBytes, availableBytes } = baseBudget(
      catalog,
      argocdMemoryBytes,
      wanted,
      profile,
    );
    return {
      module,
      nameKey,
      aboutKey,
      added: fresh
        .map((entry) => entry.name)
        .filter((entry) => entry !== module),
      memoryBytes: fresh.reduce((sum, entry) => sum + entry.memoryBytes, 0),
      missingBytes: Math.max(0, neededBytes - availableBytes),
    };
  });
}

// Service proposé qui correspond à un module ; undefined pour un module technique.
export function offeredService(module: string) {
  return OFFERED_SERVICES.find((entry) => entry.module === module);
}

// Domaine et émetteur en place : ceux de la dernière demande, sinon déduits des adresses des modules.
// Pourquoi déduire : la console oublie la dernière demande en redémarrant, et une demande sans émetteur retirerait
// leurs certificats aux modules installés. L'agent ne rapporte que des adresses https : elles prouvent l'émetteur.
export function currentOptions(
  request: BootstrapRequestInfo | null,
  base: ClusterBase,
): BootstrapOptions {
  if (request?.domain) {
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
  return {};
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
