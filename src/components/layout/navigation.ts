import {
  Activity,
  Boxes,
  History,
  LayoutDashboard,
  LayoutGrid,
  Server,
  type LucideIcon,
} from "lucide-react";

// Droits utiles à la navigation : seuls deux booléens, fournis par l'application (la vérification reste côté API).
export interface NavRights {
  canPortal: boolean;
  canSupervise: boolean;
}

// Droit requis pour afficher une entrée.
export type NavRight = "portal" | "supervise";

// Section de la navigation latérale, dans l'ordre d'affichage.
export type NavSectionId = "pinned" | "portal" | "supervision";

// Entrée de navigation : libellé, icône, droit requis, et lien (absent tant que la page n'existe pas).
export interface NavEntry {
  id: string;
  label: string;
  icon: LucideIcon;
  right: NavRight;
  section: Exclude<NavSectionId, "pinned">;
  // Entrée épinglée : elle apparaît aussi en tête de navigation, dans la section « Épinglés ».
  pinned?: boolean;
  href?: string;
  // Rubrique parente, pour le fil d'Ariane (ex. « Supervision » pour « Applications »).
  parentLabel?: string;
}

// Titres des sections, affichés (ou lus seuls quand la navigation est repliée).
export const NAV_SECTION_TITLES: Record<NavSectionId, string> = {
  pinned: "Épinglés",
  portal: "Portail",
  supervision: "Supervision",
};

// Entrées de la console. Les entrées sans href sont montrées comme « bientôt disponibles » :
// leur page arrive avec les tickets de supervision, on ne crée pas de lien mort.
export const NAV_ENTRIES: NavEntry[] = [
  {
    id: "services",
    label: "Services",
    icon: LayoutGrid,
    right: "portal",
    section: "portal",
    pinned: true,
    href: "/",
  },
  // Vue d'ensemble en tête de Supervision : c'est la page d'accueil du superadmin.
  {
    id: "overview",
    label: "Vue d'ensemble",
    icon: LayoutDashboard,
    right: "supervise",
    section: "supervision",
    href: "/supervision",
    parentLabel: "Supervision",
  },
  {
    id: "applications",
    label: "Applications",
    icon: Server,
    right: "supervise",
    section: "supervision",
    pinned: true,
    href: "/supervision/applications",
    parentLabel: "Supervision",
  },
  {
    id: "resources",
    label: "Ressources",
    icon: Boxes,
    right: "supervise",
    section: "supervision",
    href: "/supervision/ressources",
    parentLabel: "Supervision",
  },
  {
    id: "events",
    label: "Événements",
    icon: Activity,
    right: "supervise",
    section: "supervision",
    href: "/supervision/evenements",
    parentLabel: "Supervision",
  },
  {
    id: "history",
    label: "Historique",
    icon: History,
    right: "supervise",
    section: "supervision",
    href: "/supervision/historique",
    parentLabel: "Supervision",
  },
];

// Indique si l'utilisateur a le droit d'une entrée donnée.
// Pourquoi une table explicite : chaque droit a un seul booléen, lu une fois, sans logique cachée.
function hasRight(rights: NavRights, right: NavRight): boolean {
  return right === "portal" ? rights.canPortal : rights.canSupervise;
}

// Sections visibles pour ces droits, dans l'ordre : Épinglés, Portail, Supervision.
// Une section sans entrée autorisée disparaît entièrement.
export function getNavSections(
  rights: NavRights,
): { id: NavSectionId; title: string; entries: NavEntry[] }[] {
  const allowed = NAV_ENTRIES.filter((entry) => hasRight(rights, entry.right));
  const sections: { id: NavSectionId; entries: NavEntry[] }[] = [
    { id: "pinned", entries: allowed.filter((entry) => entry.pinned) },
    {
      id: "portal",
      entries: allowed.filter((entry) => entry.section === "portal"),
    },
    {
      id: "supervision",
      entries: allowed.filter((entry) => entry.section === "supervision"),
    },
  ];
  return sections
    .filter((section) => section.entries.length > 0)
    .map((section) => ({
      ...section,
      title: NAV_SECTION_TITLES[section.id],
    }));
}

// Fil d'Ariane d'un chemin : seule une entrée à lien exact en produit un ; sinon il est vide.
// Pourquoi vide par défaut : une page inconnue n'a pas de fil d'Ariane inventé.
export function getBreadcrumbs(
  pathname: string,
): { label: string; href?: string }[] {
  const entry = NAV_ENTRIES.find((item) => item.href === pathname);
  if (!entry) {
    return [];
  }
  return entry.parentLabel
    ? [{ label: entry.parentLabel }, { label: entry.label }]
    : [{ label: entry.label }];
}
