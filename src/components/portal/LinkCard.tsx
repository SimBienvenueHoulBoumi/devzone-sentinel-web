"use client";

import { ArrowUpRight, Lock } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { Link } from "@/models";
import { ServiceSymbol } from "./ServiceSymbol";

// Props de la carte : un lien de service, affichage seulement.
export interface LinkCardProps {
  link: Link;
  // Appelé quand l'utilisateur ouvre le service.
  onOpen?: (name: string) => void;
}

// Carte d'un service : le lien ouvre l'URL dans un nouvel onglet ; le nom accessible l'annonce.
// Un service que l'utilisateur ne peut pas ouvrir reste visible, sans lien : il sait qu'il existe et quoi demander.
// Pourquoi le texte masqué : un lecteur d'écran doit savoir que le lien ouvre un autre onglet.
export function LinkCard({ link, onOpen }: LinkCardProps) {
  const { t } = useI18n();
  if (link.allowed === false) {
    return (
      <article className="bg-shell-active/60 flex h-full min-h-36 flex-col justify-between gap-4 p-5">
        <Lock aria-hidden="true" size={24} className="text-muted" />
        <div className="min-w-0">
          <h3 className="font-display text-muted font-bold">{link.name}</h3>
          <p className="text-muted text-sm">{t("services.denied")}</p>
        </div>
      </article>
    );
  }
  // Le lien couvre toute la carte (after:inset-0) : la zone de clic est grande, un seul lien est annoncé.
  return (
    <article className="group bg-paper hover:border-signal-strong focus-within:border-signal-strong relative flex h-full min-h-36 flex-col justify-between gap-4 border-t-4 border-transparent p-5 pt-4 transition-colors">
      <div className="flex items-start justify-between">
        <ServiceSymbol name={link.name} />
        <ArrowUpRight
          aria-hidden="true"
          size={18}
          className="text-muted group-hover:text-signal-strong"
        />
      </div>
      <div className="min-w-0">
        <h3 className="font-display font-bold">
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpen?.(link.name)}
            className="focus-visible:outline-signal rounded-sm after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {link.name}
            {/* L'espace doit être un nœud texte explicite : un espace dans le span masqué est perdu dans le nom accessible. */}{" "}
            <span className="sr-only">{t("common.newTab")}</span>
          </a>
        </h3>
        {link.description ? (
          <p className="text-muted text-sm">{link.description}</p>
        ) : null}
      </div>
    </article>
  );
}
