"use client";

import { useI18n } from "@/i18n/provider";
import { PagedList, Panel } from "@/components/ui";
import type { Link } from "@/models";
import { LinkCard } from "./LinkCard";

// Deux rangées de quatre.
const PAGE_SIZE = 8;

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
  const title = name || t("services.ungrouped");
  return (
    <Panel bare title={title}>
      <PagedList
        label={title}
        items={links}
        pageSize={PAGE_SIZE}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        keyOf={(link) => `${link.name}-${link.url}`}
        render={(link) => (
          <LinkCard link={link} onOpen={onOpen} onRenew={onRenew} />
        )}
      />
    </Panel>
  );
}
