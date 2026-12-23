"use client";

import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AppShell, getBreadcrumbs, type NavRights } from "@/components/layout";
import { useSidenavCollapsed } from "@/hooks";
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
    >
      {children}
    </AppShell>
  );
}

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
