"use client";

import { useI18n } from "@/i18n/provider";
import { Panel } from "@/components/ui";
import type { Link } from "@/models";
import { LinkCard } from "./LinkCard";

// Props d'un groupe de liens : son nom et ses liens déjà triés par le service.
export interface LinkGroupProps {
  name: string;
  links: Link[];
  onOpen?: (name: string) => void;
  onRenew?: () => void;
}

// Panneau d'un groupe du portail : le titre du groupe est le titre du panneau (h2 sous le h1 de la page).
// Pourquoi sans fond : chaque service est déjà un bloc, posé directement sur la page.
export function LinkGroup({ name, links, onOpen, onRenew }: LinkGroupProps) {
  const { t } = useI18n();
  return (
    <Panel bare title={name || t("services.ungrouped")}>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {links.map((link) => (
          <li key={`${link.name}-${link.url}`}>
            <LinkCard link={link} onOpen={onOpen} onRenew={onRenew} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
