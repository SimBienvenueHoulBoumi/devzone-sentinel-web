"use client";

import type { ReactNode } from "react";
import {
  LinkSymbol,
  LinkText,
  serviceSurface,
  type LinkCardProps,
} from "./LinkCard";

// Props de la ligne : le service, puis ce que l'administrateur en voit et peut en faire.
export interface ServiceRowProps extends LinkCardProps {
  // Nom technique du service, d'où vient son symbole quand le nom affiché est traduit.
  symbol?: string;
  badge?: ReactNode;
  details?: ReactNode;
  actions?: ReactNode;
}

// Ligne d'un service : nom, état, actions, dans trois colonnes identiques d'une ligne à l'autre.
// Pourquoi pas une grille de cartes : un service sans action s'y étirerait à la hauteur de celui qui en a quatre.
// Sur une tablette, les actions passent dessous ; sur un téléphone, tout s'empile, aligné sous le nom.
export function ServiceRow({
  symbol,
  badge,
  details,
  actions,
  ...service
}: ServiceRowProps) {
  return (
    <article
      className={`relative grid items-center gap-x-6 gap-y-2 border-l-4 border-transparent py-3 pr-4 pl-3 md:grid-cols-2 lg:min-h-18 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,7fr)] ${serviceSurface(service.link)}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <LinkSymbol link={service.link} symbol={symbol} />
        <LinkText {...service} />
      </div>
      {badge || details ? (
        <div className="flex min-w-0 flex-col items-start gap-0.5 pl-10 text-sm md:pl-0">
          {badge}
          {details}
        </div>
      ) : null}
      {/* Au-dessus du lien qui couvre la ligne : un bouton ne doit pas ouvrir le service. */}
      {actions ? (
        <div className="relative z-10 flex flex-wrap gap-2 pl-10 md:col-span-2 lg:col-span-1 lg:col-start-3 lg:justify-end lg:pl-0">
          {actions}
        </div>
      ) : null}
    </article>
  );
}
