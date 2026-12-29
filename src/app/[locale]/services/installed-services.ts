import { offeredService } from "@/components/configuration";
import type { BaseModuleStatus, Link } from "@/models";
import { SYNC_EXTERNAL } from "@/models";
import { sameAddress } from "@/models/address";

// Service installé tel que l'administrateur le voit : son lien, et le module qui permet de le retirer.
export interface InstalledService {
  // Lien publié ; null tant que le service n'a pas d'adresse (il démarre, il dort).
  link: Link | null;
  // Module proposé par devzone ; undefined pour un service dont la plateforme a besoin, ou installé autrement.
  module?: BaseModuleStatus;
}

// Nom sous lequel un module se présente dans le portail, quand ce n'est pas le sien.
const PORTAL_NAMES: Record<string, string> = { monitoring: "grafana" };

// Vrai si ce lien ouvre ce module : même adresse, sinon même nom.
function matches(link: Link, module: BaseModuleStatus): boolean {
  return (
    (module.url !== undefined &&
      sameAddress(module.url) === sameAddress(link.url)) ||
    link.name.toLowerCase() === (PORTAL_NAMES[module.name] ?? module.name)
  );
}

// Réunit les liens du portail et les modules installés, un service par ligne, liens d'abord.
export function installedServices(
  links: Link[],
  modules: BaseModuleStatus[],
): InstalledService[] {
  const services = modules.filter(
    (entry) => offeredService(entry.name) && entry.sync !== SYNC_EXTERNAL,
  );
  const linked = links.map((link) => ({
    link,
    module: services.find((entry) => matches(link, entry)),
  }));
  const shown = new Set(linked.map(({ module }) => module?.name));
  return [
    ...linked,
    ...services
      .filter((entry) => !shown.has(entry.name))
      .map((module) => ({ link: null, module })),
  ];
}
