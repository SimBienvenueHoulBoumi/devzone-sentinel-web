"use client";

import type { ReactNode } from "react";
import { Dialog } from "./Dialog";

// Props du panneau latéral : titre annoncé, contenu, fermeture.
export interface DrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

// Panneau latéral pour le détail d'un élément, ou la navigation sur mobile.
// Pourquoi le même socle que la modale : même piège de focus, même retour du focus, même fermeture par Échap.
export function Drawer({ open, title, onClose, children }: DrawerProps) {
  return (
    <Dialog open={open} title={title} onClose={onClose} variant="side">
      {children}
    </Dialog>
  );
}
