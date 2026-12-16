"use client";

import Link from "next/link";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { useId } from "react";
import { getNavSections, type NavEntry, type NavRights } from "./navigation";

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

// Navigation latérale : sections selon les droits, repliable, entrée courante signalée.
// Pourquoi 'use client' : le lien courant et le repli dépendent du navigateur ; les données viennent des props.
export function SideNav({
  rights,
  currentPath,
  collapsed,
  onToggle,
  onNavigate,
}: SideNavProps) {
  const navId = useId();
  const sections = getNavSections(rights);

  return (
    <nav
      id={navId}
      aria-label="Navigation principale"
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
            aria-label={
              collapsed ? "Déployer la navigation" : "Replier la navigation"
            }
            className="text-muted hover:bg-mist hover:text-graphite focus-visible:outline-signal rounded-md p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {collapsed ? (
              <ChevronsRight aria-hidden="true" size={20} />
            ) : (
              <ChevronsLeft aria-hidden="true" size={20} />
            )}
          </button>
        </div>
      ) : null}
      {sections.map((section) => (
        <div key={section.id} className="flex flex-col gap-1">
          <p
            className={
              collapsed
                ? "border-line text-muted mx-3 border-t pt-2 text-center text-xs"
                : "text-muted px-3 text-xs font-semibold tracking-wide uppercase"
            }
          >
            {collapsed ? (
              <span className="sr-only">{section.title}</span>
            ) : (
              section.title
            )}
          </p>
          <ul className="flex flex-col gap-1 px-2">
            {section.entries.map((entry) => (
              <li key={`${section.id}-${entry.id}`}>
                <NavItem
                  entry={entry}
                  active={
                    entry.href !== undefined && entry.href === currentPath
                  }
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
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
  const Icon = entry.icon;
  const layout = `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
    collapsed ? "justify-center" : ""
  }`;
  const content = (
    <>
      <Icon aria-hidden="true" size={20} className="shrink-0" />
      <span className={collapsed ? "sr-only" : "truncate"}>{entry.label}</span>
      {!entry.href && !collapsed ? (
        <span className="text-muted ml-auto text-xs font-normal">Bientôt</span>
      ) : null}
    </>
  );

  // Entrée sans page : affichée mais non cliquable, pour ne pas mener à un lien mort.
  if (!entry.href) {
    return (
      <span
        aria-disabled="true"
        title={collapsed ? entry.label : undefined}
        className={`${layout} text-muted cursor-not-allowed`}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={entry.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? entry.label : undefined}
      className={`${layout} focus-visible:outline-signal focus-visible:outline-2 focus-visible:outline-offset-2 ${
        active ? "bg-lagoon text-paper" : "text-graphite hover:bg-mist"
      }`}
    >
      {content}
    </Link>
  );
}
