"use client";

import { useI18n } from "@/i18n/provider";
import { Panel } from "@/components/ui";
import type { Link } from "@/models";
import { LinkCard } from "./LinkCard";

// Props d'un groupe de liens : son nom et ses liens déjà triés par le service.
export interface LinkGroupProps {
  name: string;
  links: Link[];
}

// Panneau d'un groupe du portail : le titre du groupe est le titre du panneau (h2 sous le h1 de la page).
// Pourquoi un Panel : chaque groupe de services devient une carte titrée, comme les tableaux de bord des consoles.
export function LinkGroup({ name, links }: LinkGroupProps) {
  const { t } = useI18n();
  return (
    <Panel title={name || t("services.ungrouped")}>
      <ul className="divide-line [&>li]:border-line grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3 [&>li]:border-b">
        {links.map((link) => (
          <li key={`${link.name}-${link.url}`}>
            <LinkCard link={link} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
