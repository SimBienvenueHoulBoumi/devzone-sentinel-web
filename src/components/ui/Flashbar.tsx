"use client";

import { Alert, type AlertLevel } from "./Alert";

// Message d'un bandeau : identifiant pour le fermer, niveau, titre facultatif et texte.
export interface FlashbarItem {
  id: string;
  level: AlertLevel;
  title?: string;
  message: string;
}

// Props du bandeau : messages à afficher et fermeture d'un message.
export interface FlashbarProps {
  items: FlashbarItem[];
  onDismiss?: (id: string) => void;
}

// Bandeau d'alertes en haut du contenu, empilé ; ne rend rien quand il n'y a aucun message.
// Pourquoi 'use client' : la fermeture d'un message est une action côté navigateur.
export function Flashbar({ items, onDismiss }: FlashbarProps) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2" aria-label="Messages de la page">
      {items.map((item) => (
        <Alert
          key={item.id}
          level={item.level}
          title={item.title}
          onDismiss={onDismiss ? () => onDismiss(item.id) : undefined}
        >
          {item.message}
        </Alert>
      ))}
    </div>
  );
}
