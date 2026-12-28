import {
  Activity,
  Boxes,
  HeartPulse,
  History,
  Home,
  LayoutGrid,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { MessageKey, Translator } from "@/i18n";

// Droits utiles à la navigation : seuls deux booléens, fournis par l'application (la vérification reste côté API).
export interface NavRights {
  canPortal: boolean;
  canSupervise: boolean;
}

// Droit requis pour afficher une entrée.
export type NavRight = "portal" | "supervise";

// Entrée de navigation : libellé, icône, droit requis et lien.
export interface NavEntry {
  id: string;
  // Clé du libellé dans les dictionnaires : le texte dépend de la langue de la page.
  labelKey: MessageKey;
  icon: LucideIcon;
  right: NavRight;
  href: string;
}

// Entrées de la console, dans l'ordre d'affichage : une liste plate, nommée par ce qu'on y fait.
// Pourquoi aucune section : l'utilisateur cherche une tâche, pas un découpage technique.
export const NAV_ENTRIES: NavEntry[] = [
  {
    id: "home",
    labelKey: "nav.home",
    icon: Home,
    right: "portal",
    href: "/",
  },
  {
    id: "services",
    labelKey: "nav.services",
    icon: LayoutGrid,
    right: "portal",
    href: "/services",
  },
  {
    id: "health",
    labelKey: "nav.health",
    icon: HeartPulse,
    right: "supervise",
    href: "/sante",
  },
  {
    id: "applications",
    labelKey: "nav.applications",
    icon: Boxes,
    right: "supervise",
    href: "/applications",
  },
  {
    id: "resources",
    labelKey: "nav.resources",
    icon: Activity,
    right: "supervise",
    href: "/ressources",
  },
  {
    id: "activity",
    labelKey: "nav.activity",
    icon: History,
    right: "supervise",
    href: "/activite",
  },
  {
    id: "members",
    labelKey: "nav.members",
    icon: Users,
    right: "supervise",
    href: "/membres",
  },
  {
    // Dernière entrée : la configuration est un réglage, pas une tâche courante.
    id: "configuration",
    labelKey: "nav.configuration",
    icon: Settings,
    right: "supervise",
    href: "/configuration",
  },
];

// Indique si l'utilisateur a le droit d'une entrée donnée.
// Pourquoi une table explicite : chaque droit a un seul booléen, lu une fois, sans logique cachée.
function hasRight(rights: NavRights, right: NavRight): boolean {
  return right === "portal" ? rights.canPortal : rights.canSupervise;
}

// Entrées visibles pour ces droits, dans l'ordre : les entrées réservées au superadmin sont masquées aux autres.
export function getNavEntries(rights: NavRights): NavEntry[] {
  return NAV_ENTRIES.filter((entry) => hasRight(rights, entry.right));
}

// Indique si une entrée correspond au chemin courant, y compris pour une page enfant (ex. détail d'application).
// Pourquoi exclure la racine : « / » ne doit pas rester actif sur toutes les pages.
export function isEntryActive(href: string, pathname: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Fil d'Ariane d'un chemin : une entrée connue produit « Accueil › <entrée> » ; sinon il est vide.
// Pourquoi vide par défaut : une page inconnue n'a pas de fil d'Ariane inventé.
export function getBreadcrumbs(
  pathname: string,
  t: Translator["t"],
): { label: string; href?: string }[] {
  const entry = NAV_ENTRIES.find((item) => item.href === pathname);
  if (!entry) {
    return [];
  }
  if (entry.href === "/") {
    return [{ label: t(entry.labelKey) }];
  }
  return [{ label: t("nav.home"), href: "/" }, { label: t(entry.labelKey) }];
}
