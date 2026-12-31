import type { BaseModule, BaseModuleStatus, Link } from "@/models";
import { SYNC_EXTERNAL } from "@/models";
import { sameAddress } from "@/models/address";

// Service installé tel que l'administrateur le voit : son lien, et le module qui permet de le retirer.
export interface InstalledService {
  // Lien publié ; null tant que le service n'a pas d'adresse (il démarre, il dort).
  link: Link | null;
  // Module proposé par devzone ; undefined pour un service dont la plateforme a besoin, ou installé autrement.
  module?: BaseModuleStatus;
}

// Vrai si ce lien ouvre ce module : même adresse, sinon un rôle du module, sinon le même nom.
function matches(
  link: Link,
  module: BaseModuleStatus,
  about: BaseModule,
): boolean {
  return (
    (module.url !== undefined &&
      sameAddress(module.url) === sameAddress(link.url)) ||
    (about.roles ?? []).some(({ key }) => link.roles?.includes(key)) ||
    link.name.toLowerCase() === module.name
  );
}

// Réunit les liens du portail et les modules installés, un service par ligne, liens d'abord.
export function installedServices(
  links: Link[],
  modules: BaseModuleStatus[],
  catalog: BaseModule[] = [],
): InstalledService[] {
  const about = new Map(
    catalog
      .filter((entry) => entry.service)
      .map((entry) => [entry.name, entry]),
  );
  const services = modules.filter(
    (entry) => about.has(entry.name) && entry.sync !== SYNC_EXTERNAL,
  );
  const linked = links.map((link) => ({
    link,
    module: services.find((entry) =>
      matches(link, entry, about.get(entry.name) as BaseModule),
    ),
  }));
  const shown = new Set(linked.map(({ module }) => module?.name));
  return [
    ...linked,
    ...services
      .filter((entry) => !shown.has(entry.name))
      .map((module) => ({ link: null, module })),
  ];
}
