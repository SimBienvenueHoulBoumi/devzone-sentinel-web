"use client";

import Link from "next/link";
import {
  getNavGroups,
  isEntryActive,
  type NavEntry,
  type NavRights,
} from "./navigation";
import { useI18n } from "@/i18n/provider";

// Props du menu : droits, chemin courant, présentation, et action après un clic.
export interface MainNavProps {
  rights: NavRights;
  currentPath: string;
  // Vertical, dans le tiroir des petits écrans ; sinon horizontal, dans le bandeau.
  stacked?: boolean;
  // Appelé après un clic sur une entrée (ferme le tiroir mobile).
  onNavigate?: () => void;
}

// Menu principal : entrées selon les droits, réunies par section, entrée courante posée sur la couleur de la page.
// Pourquoi une seule définition pour les deux présentations : mêmes entrées, même ordre et mêmes noms partout.
export function MainNav({
  rights,
  currentPath,
  stacked = false,
  onNavigate,
}: MainNavProps) {
  const { t } = useI18n();
  const bar = !stacked;
  return (
    <nav
      aria-label={t("nav.main")}
      className={bar ? "flex" : "flex flex-col gap-4"}
    >
      {getNavGroups(rights).map(({ section, entries }) => (
        <ul
          key={section ?? "top"}
          aria-label={section ? t(`nav.sections.${section}`) : undefined}
          className={
            bar
              ? `flex ${section === "manage" ? "ml-auto" : ""}`
              : "border-line flex flex-col border-t pt-4 first:border-t-0 first:pt-0"
          }
        >
          {entries.map((entry) => (
            <li key={entry.id}>
              <NavItem
                entry={entry}
                active={isEntryActive(entry.href, currentPath)}
                bar={bar}
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </ul>
      ))}
    </nav>
  );
}

// Classes d'une entrée selon la présentation et l'état ; l'entrée courante se voit aussi au fond et à la graisse.
const ITEM_CLASSES = {
  bar: {
    active: "bg-shell text-lagoon font-bold",
    idle: "text-lagoon-ink font-medium hover:bg-lagoon-hover hover:text-paper",
  },
  stack: {
    active: "bg-lagoon text-paper font-bold",
    idle: "text-graphite font-medium hover:bg-shell",
  },
};

// Entrée du menu : icône et libellé ; dans le bandeau, l'icône s'efface quand la place manque.
function NavItem({
  entry,
  active,
  bar,
  onNavigate,
}: {
  entry: NavEntry;
  active: boolean;
  bar: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useI18n();
  const Icon = entry.icon;
  const state = ITEM_CLASSES[bar ? "bar" : "stack"][active ? "active" : "idle"];
  return (
    <Link
      href={entry.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`focus-visible:outline-beacon flex h-11 items-center gap-2 px-3.5 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 ${state}`}
    >
      <Icon
        aria-hidden="true"
        size={17}
        className={bar ? "hidden shrink-0 xl:block" : "shrink-0"}
      />
      {t(entry.labelKey)}
    </Link>
  );
}
