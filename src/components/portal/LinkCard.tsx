"use client";

import { ExternalLink, Lock } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { Link } from "@/models";
import { ServiceAvatar } from "./ServiceAvatar";

// Props de la carte : un lien de service, affichage seulement.
export interface LinkCardProps {
  link: Link;
}

// Carte d'un service : le lien ouvre l'URL dans un nouvel onglet ; le nom accessible l'annonce.
// Un service que l'utilisateur ne peut pas ouvrir reste visible, sans lien : il sait qu'il existe et quoi demander.
// Pourquoi le texte masqué : un lecteur d'écran doit savoir que le lien ouvre un autre onglet.
export function LinkCard({ link }: LinkCardProps) {
  const { t } = useI18n();
  if (link.allowed === false) {
    return (
      <article className="border-line bg-shell/60 flex h-full items-start gap-3 rounded-lg border p-4">
        <span className="bg-shell-active text-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Lock aria-hidden="true" size={18} />
        </span>
        <div className="min-w-0">
          <h3 className="text-muted font-semibold">{link.name}</h3>
          <p className="text-muted text-sm">{t("services.denied")}</p>
        </div>
      </article>
    );
  }
  // Le lien couvre toute la carte (after:inset-0) : la zone de clic est grande, un seul lien est annoncé.
  return (
    <article className="border-line hover:border-signal-strong focus-within:border-signal-strong relative flex h-full items-start gap-3 rounded-lg border p-4 transition-colors">
      <ServiceAvatar name={link.name} />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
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
      <ExternalLink
        aria-hidden="true"
        size={16}
        className="text-muted shrink-0"
      />
    </article>
  );
}
