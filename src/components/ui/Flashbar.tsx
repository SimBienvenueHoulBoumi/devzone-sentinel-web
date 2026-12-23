"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { Alert, type AlertLevel } from "./Alert";

// Message d'un bandeau : identifiant pour le fermer, niveau, titre facultatif, texte et lien facultatif vers la vue concernée.
export interface FlashbarItem {
  id: string;
  level: AlertLevel;
  title?: string;
  message: string;
  link?: { href: string; label: string };
}

// Props du bandeau : messages à afficher et fermeture d'un message.
export interface FlashbarProps {
  items: FlashbarItem[];
  onDismiss?: (id: string) => void;
}

// Bandeau d'alertes en haut du contenu, empilé ; ne rend rien quand il n'y a aucun message.
// Pourquoi 'use client' : la fermeture d'un message est une action côté navigateur.
export function Flashbar({ items, onDismiss }: FlashbarProps) {
  const { t } = useI18n();
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2" aria-label={t("common.pageMessages")}>
      {items.map((item) => (
        <Alert
          key={item.id}
          level={item.level}
          title={item.title}
          onDismiss={onDismiss ? () => onDismiss(item.id) : undefined}
        >
          {item.message}
          {item.link ? (
            // Pourquoi un lien dans le message : l'alerte renvoie directement à la vue qui explique le problème.
            <>
              {" "}
              <Link
                href={item.link.href}
                className="text-signal-strong focus-visible:outline-signal font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {item.link.label}
              </Link>
            </>
          ) : null}
        </Alert>
      ))}
    </div>
  );
}
