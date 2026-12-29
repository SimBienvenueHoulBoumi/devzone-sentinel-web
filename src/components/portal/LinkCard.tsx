"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, Lock } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { Link } from "@/models";
import { ServiceSymbol } from "./ServiceSymbol";

// Props de la carte : un lien de service, affichage seulement.
export interface LinkCardProps {
  link: Link;
  // Appelé quand l'utilisateur ouvre le service.
  onOpen?: (name: string) => void;
  // Relit les droits de l'utilisateur ; proposé sur un service qu'il ne peut pas ouvrir.
  onRenew?: () => void;
  // État du service et actions de l'administrateur ; absents pour les autres utilisateurs.
  badge?: ReactNode;
  footer?: ReactNode;
}

// Fond commun des cartes de service, installées ou proposées : même hauteur, mêmes marges.
// Le texte suit le symbole et prend la place libre (flex-1) : les titres d'une rangée sont à la même hauteur, et les
// boutons aussi, en bas.
export const SERVICE_CARD_CLASS =
  "relative flex h-full min-h-36 flex-col gap-4 border-t-4 border-transparent p-5 pt-4";

// Carte d'un service : le lien ouvre l'URL dans un nouvel onglet ; le nom accessible l'annonce.
// Un service que l'utilisateur ne peut pas ouvrir reste visible, sans lien : il sait qu'il existe et quoi demander.
// Un service sans adresse encore connue (il démarre, il dort) est montré sans lien.
// Pourquoi le texte masqué : un lecteur d'écran doit savoir que le lien ouvre un autre onglet.
export function LinkCard({
  link,
  onOpen,
  onRenew,
  badge,
  footer,
}: LinkCardProps) {
  const { t } = useI18n();
  const denied = link.allowed === false;
  const opens = !denied && link.url !== "";
  const text = denied ? t("services.denied") : link.description;
  return (
    <article
      className={`${SERVICE_CARD_CLASS} ${
        denied
          ? "bg-shell-active/60"
          : opens
            ? "group bg-paper hover:border-signal-strong focus-within:border-signal-strong transition-colors"
            : "bg-paper"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        {denied ? (
          <Lock aria-hidden="true" size={28} className="text-muted" />
        ) : (
          <ServiceSymbol name={link.name} />
        )}
        {badge ??
          (opens ? (
            <ArrowUpRight
              aria-hidden="true"
              size={18}
              className="text-muted group-hover:text-signal-strong"
            />
          ) : null)}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className={`font-display font-bold ${denied ? "text-muted" : ""}`}>
          {opens ? (
            // Le lien couvre toute la carte (after:inset-0) : la zone de clic est grande, un seul lien est annoncé.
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
          ) : (
            link.name
          )}
        </h3>
        {text ? <p className="text-muted text-sm break-words">{text}</p> : null}
        {denied && onRenew ? (
          <button
            type="button"
            onClick={onRenew}
            aria-label={t("services.renewLabel", { service: link.name })}
            className="text-signal-strong focus-visible:outline-signal mt-2 cursor-pointer rounded-sm text-left text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {t("services.renew")}
          </button>
        ) : null}
      </div>
      {/* Au-dessus du lien qui couvre la carte : un bouton ne doit pas ouvrir le service. */}
      {footer ? <div className="relative z-10">{footer}</div> : null}
    </article>
  );
}
