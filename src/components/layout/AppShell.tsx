"use client";

import type { ReactNode } from "react";
import { Breadcrumbs, Drawer, type BreadcrumbItem } from "@/components/ui";
import type { PlatformStatus } from "@/models";
import { useI18n } from "@/i18n/provider";
import { MainNav } from "./MainNav";
import { TopBar } from "./TopBar";
import type { NavRights } from "./navigation";

// Props de la coque : données d'affichage et état de navigation, tous fournis par le conteneur client.
export interface AppShellProps {
  platform: PlatformStatus;
  rights: NavRights;
  currentPath: string;
  // Requête de recherche déjà saisie, rappelée dans le champ de la barre haute.
  defaultQuery: string;
  mobileNavOpen: boolean;
  onMobileNavChange: (open: boolean) => void;
  breadcrumbs: BreadcrumbItem[];
  // Avertissement global au-dessus du contenu (mise à jour disponible), fourni par le conteneur.
  notice?: ReactNode;
  // Choix du cluster : dans la barre haute, et dans le tiroir du téléphone où la barre n'a pas la place.
  clusterChoice?: (onPaper: boolean) => ReactNode;
  children: ReactNode;
}

// Coque de la console : un bandeau pétrole (marque, recherche, menu horizontal), puis le contenu sur la couleur de la page.
// Pourquoi l'état vient de l'extérieur : la coque reste un composant d'affichage, sans hook ni service.
// Pourquoi le menu masqué sous lg : ses huit entrées n'y tiennent pas ; il passe dans un tiroir, sans duplication de logique.
// Pourquoi un fil d'Ariane à partir du troisième niveau : avant, le menu dit déjà où l'on est.
export function AppShell({
  platform,
  rights,
  currentPath,
  defaultQuery,
  mobileNavOpen,
  onMobileNavChange,
  breadcrumbs,
  notice,
  clusterChoice,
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
      <header className="bg-lagoon text-paper sticky top-0 z-30">
        <div className="mx-auto max-w-360 px-4 lg:px-10">
          <TopBar
            platform={platform}
            defaultQuery={defaultQuery}
            rights={rights}
            clusterChoice={clusterChoice?.(false)}
            onOpenNav={() => onMobileNavChange(true)}
          />
          <div className="hidden lg:block">
            <MainNav rights={rights} currentPath={currentPath} />
          </div>
        </div>
      </header>
      <Drawer
        open={mobileNavOpen}
        title={t("nav.drawer")}
        onClose={() => onMobileNavChange(false)}
      >
        {clusterChoice ? (
          <div className="mb-4 sm:hidden">{clusterChoice(true)}</div>
        ) : null}
        <MainNav
          rights={rights}
          currentPath={currentPath}
          stacked
          onNavigate={() => onMobileNavChange(false)}
        />
      </Drawer>
      <main
        id="contenu"
        tabIndex={-1}
        className="mx-auto w-full max-w-360 min-w-0 flex-1 px-4 pt-6 pb-16 focus:outline-none lg:px-10 lg:pt-8"
      >
        {breadcrumbs.length > 2 ? <Breadcrumbs items={breadcrumbs} /> : null}
        {notice ? <div className="mt-4">{notice}</div> : null}
        <div className="mt-4">{children}</div>
      </main>
    </div>
  );
}
