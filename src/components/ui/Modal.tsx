"use client";

import type { ReactNode } from "react";
import { Dialog } from "./Dialog";

// Props de la modale : titre annoncé, contenu, fermeture (Échap, bouton « Fermer », ou demande du parent).
export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}

// Modale centrée pour les formulaires et les détails ; le focus est piégé et rendu à l'élément d'origine.
// Pourquoi 'use client' : la gestion du focus et du clavier n'existe que dans le navigateur.
export function Modal({ open, title, onClose, wide, children }: ModalProps) {
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      variant="center"
      wide={wide}
    >
      {children}
    </Dialog>
  );
}
