"use client";

import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AppShell, getBreadcrumbs, type NavRights } from "@/components/layout";
import { UpdateNotice } from "@/components/layout/UpdateNotice";
import { useSidenavCollapsed, useUpdateNotice } from "@/hooks";
import { useI18n, useVisiblePathname } from "@/i18n/provider";
import type { PlatformStatus } from "@/models";

// Props du conteneur de console : droits et état global lus côté serveur, puis les pages enfants.
export interface ConsoleFrameProps {
  access: NavRights;
  platformStatus: PlatformStatus;
  children: ReactNode;
}

// Conteneur client de la console : il porte l'état d'interface (repli, tiroir mobile, recherche)
// et le transmet à la coque, qui reste sans état.
// Pourquoi ici et pas dans la coque : les hooks et le routeur ne peuvent être appelés que depuis un composant client.
export function ConsoleFrame({
  access,
  platformStatus,
  children,
}: ConsoleFrameProps) {
  const { t } = useI18n();
  const pathname = useVisiblePathname();
  const query = useSearchParams().get("q") ?? "";
  const [collapsed, toggleCollapsed] = useSidenavCollapsed();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Avertissement réservé aux administrateurs ; inutile sur la page Configuration, qui montre déjà les versions.
  const updateAvailable = useUpdateNotice(access.canSupervise);
  const onConfiguration = pathname === CONFIGURATION_PATH;

  return (
    <AppShell
      platform={platformStatus}
      rights={access}
      currentPath={pathname}
      defaultQuery={query}
      collapsed={collapsed}
      onToggleCollapsed={toggleCollapsed}
      mobileNavOpen={mobileNavOpen}
      onMobileNavChange={setMobileNavOpen}
      breadcrumbs={getBreadcrumbs(pathname, t)}
      notice={
        updateAvailable && !onConfiguration ? (
          <UpdateNotice href={CONFIGURATION_UPDATES_HREF} />
        ) : null
      }
    >
      {children}
    </AppShell>
  );
}

// Page Configuration et ancre de sa section des mises à jour.
const CONFIGURATION_PATH = "/configuration";
const CONFIGURATION_UPDATES_HREF = `${CONFIGURATION_PATH}#updates`;

// Repli de la coque pendant la lecture des droits : même mise en page, sans aucune donnée ni hook de route.
// Pourquoi un composant dédié : la coque réelle lit l'URL (useSearchParams), ce qui n'est pas permis dans le repli de Suspense.
export function ConsoleFallback({ children }: { children: ReactNode }) {
  return (
    <AppShell
      platform={{ level: "unknown", unhealthyCount: 0, total: 0 }}
      rights={{ canPortal: false, canSupervise: false }}
      currentPath=""
      defaultQuery=""
      collapsed={false}
      onToggleCollapsed={() => undefined}
      mobileNavOpen={false}
      onMobileNavChange={() => undefined}
      breadcrumbs={[]}
    >
      {children}
    </AppShell>
  );
}
