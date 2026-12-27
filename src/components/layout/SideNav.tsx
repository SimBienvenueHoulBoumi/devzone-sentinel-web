"use client";

import Link from "next/link";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { useId } from "react";
import {
  getNavEntries,
  isEntryActive,
  type NavEntry,
  type NavRights,
} from "./navigation";
import { useI18n } from "@/i18n/provider";

// Props de la navigation latérale : droits, chemin courant, repli, et actions optionnelles.
export interface SideNavProps {
  rights: NavRights;
  currentPath: string;
  collapsed: boolean;
  // Absent dans le tiroir mobile : la navigation y reste dépliée et ne propose pas de repli.
  onToggle?: () => void;
  // Appelé après un clic sur une entrée (ferme le tiroir mobile).
  onNavigate?: () => void;
  // Sur l'aplat sarcelle de la coque (dark) ou sur fond blanc (tiroir mobile, light).
  tone?: NavTone;
}

// Fond de la navigation : sarcelle profond sur grand écran, blanc dans le tiroir mobile.
export type NavTone = "dark" | "light";

// Classes par fond : entrée courante, entrée au repos, bouton de repli ; texte toujours AA sur son fond.
const TONE_CLASSES: Record<
  NavTone,
  { active: string; idle: string; toggle: string }
> = {
  dark: {
    active: "bg-lagoon-bright text-paper",
    idle: "text-paper/80 hover:bg-lagoon-bright hover:text-paper",
    toggle: "text-paper/70 hover:bg-lagoon-bright hover:text-paper",
  },
  light: {
    active: "bg-signal-soft text-signal-strong",
    idle: "text-graphite hover:bg-mist",
    toggle: "text-muted hover:bg-mist hover:text-graphite",
  },
};

// Navigation latérale : liste plate selon les droits, repliable, entrée courante signalée.
// Pourquoi 'use client' : le lien courant et le repli dépendent du navigateur ; les données viennent des props.
export function SideNav({
  rights,
  currentPath,
  collapsed,
  onToggle,
  onNavigate,
  tone = "light",
}: SideNavProps) {
  const { t } = useI18n();
  const navId = useId();
  const entries = getNavEntries(rights);

  return (
    <nav
      id={navId}
      aria-label={t("nav.main")}
      className="flex h-full flex-col gap-4 overflow-y-auto py-3"
    >
      {onToggle ? (
        <div
          className={
            collapsed ? "flex justify-center" : "flex justify-end px-3"
          }
        >
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-controls={navId}
            aria-label={collapsed ? t("nav.expand") : t("nav.collapse")}
            className={`${TONE_CLASSES[tone].toggle} focus-visible:outline-signal rounded-md p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2`}
          >
            {collapsed ? (
              <ChevronsRight aria-hidden="true" size={20} />
            ) : (
              <ChevronsLeft aria-hidden="true" size={20} />
            )}
          </button>
        </div>
      ) : null}
      <ul className="flex flex-col gap-1 px-2">
        {entries.map((entry) => (
          <li key={entry.id}>
            <NavItem
              entry={entry}
              active={isEntryActive(entry.href, currentPath)}
              collapsed={collapsed}
              onNavigate={onNavigate}
              tone={tone}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Props d'une entrée : sa définition, son état courant et le repli.
interface NavItemProps {
  entry: NavEntry;
  active: boolean;
  tone: NavTone;
  collapsed: boolean;
  onNavigate?: () => void;
}

// Entrée de navigation : icône toujours présente, libellé masqué visuellement quand la barre est repliée.
// Pourquoi le libellé reste dans le DOM : le nom accessible ne doit pas disparaître avec le repli.
function NavItem({ entry, active, collapsed, onNavigate, tone }: NavItemProps) {
  const { t } = useI18n();
  const Icon = entry.icon;
  const label = t(entry.labelKey);
  const layout = `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
    collapsed ? "justify-center" : ""
  }`;

  return (
    <Link
      href={entry.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={`${layout} focus-visible:outline-signal focus-visible:outline-2 focus-visible:outline-offset-2 ${
        active ? TONE_CLASSES[tone].active : TONE_CLASSES[tone].idle
      }`}
    >
      <Icon aria-hidden="true" size={20} className="shrink-0" />
      <span className={collapsed ? "sr-only" : "truncate"}>{label}</span>
    </Link>
  );
}
