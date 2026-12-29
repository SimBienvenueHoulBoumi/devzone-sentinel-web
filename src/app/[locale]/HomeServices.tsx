"use client";

import Link from "next/link";
import { LinkCard } from "@/components/portal";
import { PANEL_LINK_CLASS } from "@/components/supervision";
import { Panel } from "@/components/ui";
import { rememberService, useRecentFirst, renewAccess } from "@/hooks";
import { useI18n } from "@/i18n/provider";
import type { Link as ServiceLink } from "@/models";

// Nombre de services à l'Accueil : une rangée de la grille ; la liste complète est la page Services.
const HOME_SERVICES = 4;

// Services de l'Accueil : les derniers ouverts d'abord, une rangée au plus.
// Pourquoi écarter ceux qui sont refusés : l'Accueil propose d'agir ; la page Services dit ce qui existe d'autre.
export function HomeServices({ links }: { links: ServiceLink[] }) {
  const { t } = useI18n();
  const ordered = useRecentFirst(links);
  const shown = ordered
    .filter((link) => link.allowed !== false)
    .slice(0, HOME_SERVICES);
  return (
    <Panel
      bare
      title={t("home.yourServices")}
      actions={
        <Link href="/services" className={PANEL_LINK_CLASS}>
          {t("home.allServices", { count: links.length })}
        </Link>
      }
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((link) => (
          <li key={`${link.name}-${link.url}`}>
            <LinkCard
              link={link}
              onOpen={rememberService}
              onRenew={renewAccess}
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
