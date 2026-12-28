"use client";

import { useI18n } from "@/i18n/provider";
import type { Link } from "@/models";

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
      <article className="flex flex-col gap-0.5 py-3">
        <h3 className="text-muted font-semibold">{link.name}</h3>
        <p className="text-muted text-sm">{t("services.denied")}</p>
      </article>
    );
  }
  return (
    <article className="flex flex-col gap-0.5 py-3">
      <h3 className="font-semibold">
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-signal-strong focus-visible:outline-signal rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {link.name}
          {/* L'espace doit être un nœud texte explicite : un espace dans le span masqué est perdu dans le nom accessible. */}{" "}
          <span className="sr-only">{t("common.newTab")}</span>
        </a>
      </h3>
      {link.description ? (
        <p className="text-muted text-sm">{link.description}</p>
      ) : null}
    </article>
  );
}
