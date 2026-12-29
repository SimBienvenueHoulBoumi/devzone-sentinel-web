"use client";

import type { ReactNode } from "react";
import { Breadcrumbs, Drawer, type BreadcrumbItem } from "@/components/ui";
import type { PlatformStatus } from "@/models";
import { useI18n } from "@/i18n/provider";
import { SideNav } from "./SideNav";
import { TopBar } from "./TopBar";
import type { NavRights } from "./navigation";

// Props de la coque : données d'affichage et état de navigation, tous fournis par le conteneur client.
export interface AppShellProps {
  platform: PlatformStatus;
  rights: NavRights;
  currentPath: string;
  // Requête de recherche déjà saisie, rappelée dans le champ de la barre haute.
  defaultQuery: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileNavOpen: boolean;
  onMobileNavChange: (open: boolean) => void;
  breadcrumbs: BreadcrumbItem[];
  // Avertissement global au-dessus du contenu (mise à jour disponible), fourni par le conteneur.
  notice?: ReactNode;
  children: ReactNode;
}

// Coque de la console : barre haute, navigation latérale (tiroir sur mobile), fil d'Ariane et contenu.
// Pourquoi l'état vient de l'extérieur : la coque reste un composant d'affichage, sans hook ni service.
// Pourquoi l'aside masqué sous md : sur mobile, la même navigation passe dans un tiroir, sans duplication de logique.
export function AppShell({
  platform,
  rights,
  currentPath,
  defaultQuery,
  collapsed,
  onToggleCollapsed,
  mobileNavOpen,
  onMobileNavChange,
  breadcrumbs,
  notice,
  children,
}: AppShellProps) {
  const { t } = useI18n();
  return (
    <div className="bg-shell flex min-h-screen flex-col">
      <a
        href="#contenu"
        className="bg-paper sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("nav.skip")}
      </a>
      <TopBar
        platform={platform}
        defaultQuery={defaultQuery}
        rights={rights}
        onOpenNav={() => onMobileNavChange(true)}
      />
      <div className="flex flex-1">
        <aside
          className={`hidden shrink-0 motion-safe:transition-[width] md:block ${
            collapsed ? "w-16" : "w-60"
          }`}
        >
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
            <SideNav
              rights={rights}
              currentPath={currentPath}
              collapsed={collapsed}
              onToggle={onToggleCollapsed}
            />
          </div>
        </aside>
        <Drawer
          open={mobileNavOpen}
          title={t("nav.drawer")}
          onClose={() => onMobileNavChange(false)}
        >
          <SideNav
            rights={rights}
            currentPath={currentPath}
            collapsed={false}
            onNavigate={() => onMobileNavChange(false)}
          />
        </Drawer>
        <main
          id="contenu"
          tabIndex={-1}
          className="border-line bg-paper min-w-0 flex-1 border-t p-4 focus:outline-none md:mr-2 md:rounded-t-xl md:border-x md:px-8 md:py-5"
        >
          <div className="mx-auto max-w-7xl">
            {breadcrumbs.length > 0 ? (
              <Breadcrumbs items={breadcrumbs} />
            ) : null}
            {notice ? <div className="mt-4">{notice}</div> : null}
            <div className="mt-4">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
