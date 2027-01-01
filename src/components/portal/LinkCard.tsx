"use client";

import { ArrowUpRight, Lock } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { Link } from "@/models";
import { ServiceSymbol } from "./ServiceSymbol";

// Props communes à la carte et à la ligne : un lien de service, affichage seulement.
export interface LinkCardProps {
  link: Link;
  // Appelé quand l'utilisateur ouvre le service.
  onOpen?: (name: string) => void;
  // Relit les droits de l'utilisateur ; proposé sur un service qu'il ne peut pas ouvrir.
  onRenew?: () => void;
}

// Vrai si l'utilisateur peut ouvrir ce service. Sans adresse encore connue (il démarre, il dort), il ne s'ouvre pas.
export function canOpen(link: Link): boolean {
  return link.allowed !== false && link.url !== "";
}

// Fond d'un bloc de service, selon qu'il s'ouvre, qu'il est refusé, ou ni l'un ni l'autre.
export function serviceSurface(link: Link): string {
  if (link.allowed === false) {
    return "bg-shell-active/60";
  }
  return canOpen(link)
    ? "group bg-paper hover:border-signal-strong focus-within:border-signal-strong transition-colors"
    : "bg-paper";
}

// Symbole du service, ou cadenas s'il est refusé.
export function LinkSymbol({ link, symbol }: { link: Link; symbol?: string }) {
  return link.allowed === false ? (
    <Lock aria-hidden="true" size={28} className="text-muted shrink-0" />
  ) : (
    <ServiceSymbol name={symbol ?? link.name} />
  );
}

// Nom d'un service, lien vers lui s'il s'ouvre, puis ce qu'il fait.
// Un service que l'utilisateur ne peut pas ouvrir reste visible, sans lien : il sait qu'il existe et quoi demander.
// Pourquoi le texte masqué : un lecteur d'écran doit savoir que le lien ouvre un autre onglet.
export function LinkText({ link, onOpen, onRenew }: LinkCardProps) {
  const { t } = useI18n();
  const denied = link.allowed === false;
  const text = denied ? t("services.denied") : link.description;
  return (
    <div className="min-w-0 flex-1">
      <h3 className={`font-display font-bold ${denied ? "text-muted" : ""}`}>
        {canOpen(link) ? (
          // Le lien couvre tout le bloc (after:inset-0) : la zone de clic est grande, un seul lien est annoncé.
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpen?.(link.name)}
            className="focus-visible:outline-signal rounded-sm after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {link.name}
            <ArrowUpRight
              aria-hidden="true"
              size={16}
              className="text-muted group-hover:text-signal-strong ml-1 inline align-[-2px]"
            />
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
          className="text-signal-strong focus-visible:outline-signal relative z-10 mt-1 cursor-pointer rounded-sm text-left text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("services.renew")}
        </button>
      ) : null}
    </div>
  );
}

// Carte d'un service : le symbole à côté du nom, pour une hauteur qui ne dépasse pas celle du texte.
export function LinkCard(props: LinkCardProps) {
  return (
    <article
      className={`relative flex h-full items-start gap-3 border-l-4 border-transparent p-4 pl-3 ${serviceSurface(props.link)}`}
    >
      <LinkSymbol link={props.link} />
      <LinkText {...props} />
    </article>
  );
}
