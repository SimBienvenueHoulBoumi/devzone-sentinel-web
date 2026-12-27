"use client";

import { useI18n } from "@/i18n/provider";
import type { Link } from "@/models";

// Props de la carte : un lien de service, affichage seulement.
export interface LinkCardProps {
  link: Link;
}

// Carte d'un service : le lien ouvre l'URL dans un nouvel onglet ; le nom accessible l'annonce.
// Pourquoi le texte masqué : un lecteur d'écran doit savoir que le lien ouvre un autre onglet.
export function LinkCard({ link }: LinkCardProps) {
  const { t } = useI18n();
  return (
    <article className="border-line bg-paper hover:border-signal flex h-full items-start gap-3 rounded-lg border p-4 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:shadow-md">
      {/* Initiale décorative sur dégradé sarcelle foncé (texte blanc : contraste AA). */}
      <span
        aria-hidden="true"
        className="from-signal-strong to-lagoon-bright text-paper flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-linear-to-br text-lg font-semibold shadow-sm"
      >
        {link.name.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0">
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
          <p className="text-muted mt-1 text-sm">{link.description}</p>
        ) : null}
      </div>
    </article>
  );
}
