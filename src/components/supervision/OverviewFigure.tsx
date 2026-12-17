import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Panel } from "@/components/ui";

// Classe commune des liens de la vue d'ensemble : même focus et même contraste que les autres liens.
// Pourquoi une constante : les liens du chiffre clé et du panneau doivent se ressembler exactement.
export const OVERVIEW_LINK_CLASS =
  "text-signal-strong focus-visible:outline-signal font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2";

// Props d'un chiffre clé : libellé (titre du panneau), icône décorative et contenu.
export interface OverviewFigureProps {
  label: string;
  icon: LucideIcon;
  children: ReactNode;
}

// Panneau d'un chiffre clé : le libellé est le titre, l'icône est à droite, décorative pour les lecteurs d'écran.
// Pourquoi le libellé en titre : chaque chiffre reste identifiable même quand sa valeur est une alerte.
export function OverviewFigure({
  label,
  icon: Icon,
  children,
}: OverviewFigureProps) {
  return (
    <Panel
      title={label}
      actions={<Icon aria-hidden="true" size={20} className="text-muted" />}
    >
      {children}
    </Panel>
  );
}

// Props de la valeur d'un chiffre : valeur affichée, précision en clair, et lien facultatif vers la vue détaillée.
export interface FigureValueProps {
  value: string;
  detail: string;
  link?: { href: string; label: string };
}

// Valeur d'un chiffre clé : le nombre en gros, son sens en clair, puis le lien vers la vue concernée si besoin.
// Pourquoi un texte à côté du nombre : un chiffre seul ne dit ni ce qu'il compte ni quoi faire.
export function FigureValue({ value, detail, link }: FigureValueProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-3xl font-semibold tabular-nums">{value}</p>
      <p className="text-muted text-sm">{detail}</p>
      {link ? (
        <Link href={link.href} className={`${OVERVIEW_LINK_CLASS} text-sm`}>
          {link.label}
        </Link>
      ) : null}
    </div>
  );
}
