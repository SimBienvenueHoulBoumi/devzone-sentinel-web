"use client";

import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useId, type ReactNode } from "react";
import {
  getNavGroups,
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
}

// Navigation latérale : entrées groupées par section selon les droits, entrée courante signalée, repli en bas.
// Pourquoi 'use client' : le lien courant et le repli dépendent du navigateur ; les données viennent des props.
export function SideNav({
  rights,
  currentPath,
  collapsed,
  onToggle,
  onNavigate,
}: SideNavProps) {
  const { t } = useI18n();
  const navId = useId();

  return (
    <nav
      id={navId}
      aria-label={t("nav.main")}
      className="flex h-full flex-col px-2 pb-2"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto py-2">
        {getNavGroups(rights).map(({ section, entries }) => (
          <NavGroup
            key={section ?? "top"}
            title={section ? t(`nav.sections.${section}`) : undefined}
            collapsed={collapsed}
          >
            {entries.map((entry) => (
              <li key={entry.id}>
                <NavItem
                  entry={entry}
                  active={isEntryActive(entry.href, currentPath)}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </NavGroup>
        ))}
      </div>
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls={navId}
          aria-label={collapsed ? t("nav.expand") : t("nav.collapse")}
          className={`text-muted hover:bg-shell-active hover:text-graphite focus-visible:outline-signal flex items-center gap-3 rounded-md px-3 py-2 text-sm focus-visible:outline-2 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden="true" size={18} />
          ) : (
            <>
              <PanelLeftClose aria-hidden="true" size={18} />
              <span className="truncate">{t("nav.collapse")}</span>
            </>
          )}
        </button>
      ) : null}
    </nav>
  );
}

// Section du menu : un titre, ou un simple trait quand la barre est repliée.
function NavGroup({
  title,
  collapsed,
  children,
}: {
  title?: string;
  collapsed: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <div>
      {title ? (
        <p
          id={titleId}
          className={
            collapsed
              ? "sr-only"
              : "text-muted px-3 py-1.5 text-xs font-semibold"
          }
        >
          {title}
        </p>
      ) : null}
      <ul
        aria-labelledby={title ? titleId : undefined}
        className={`flex flex-col gap-0.5 ${
          title && collapsed ? "border-line border-t pt-3" : ""
        }`}
      >
        {children}
      </ul>
    </div>
  );
}

// Props d'une entrée : sa définition, son état courant et le repli.
interface NavItemProps {
  entry: NavEntry;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}

// Entrée de navigation : icône toujours présente, libellé masqué visuellement quand la barre est repliée.
// Pourquoi le libellé reste dans le DOM : le nom accessible ne doit pas disparaître avec le repli.
function NavItem({ entry, active, collapsed, onNavigate }: NavItemProps) {
  const { t } = useI18n();
  const Icon = entry.icon;
  const label = t(entry.labelKey);
  const layout = `flex items-center gap-3 rounded-md px-3 py-1.5 text-sm ${
    collapsed ? "justify-center" : ""
  }`;

  return (
    <Link
      href={entry.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={`${layout} focus-visible:outline-signal focus-visible:outline-2 focus-visible:outline-offset-2 ${
        active
          ? "bg-shell-active text-graphite font-semibold"
          : "text-graphite hover:bg-shell-active/60"
      }`}
    >
      <Icon
        aria-hidden="true"
        size={18}
        className={`shrink-0 ${active ? "text-signal-strong" : "text-muted"}`}
      />
      <span className={collapsed ? "sr-only" : "truncate"}>{label}</span>
    </Link>
  );
}
