import type { ReactNode } from "react";

// Props de l'en-tête : la navigation est passée en enfant, l'en-tête reste sans logique de droits.
export interface HeaderProps {
  children?: ReactNode;
}

// En-tête commun à toutes les pages : nom de la plateforme et zone de navigation.
export function Header({ children }: HeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 px-8 py-4">
      <span className="text-lg font-semibold">devzone</span>
      {children}
    </header>
  );
}
