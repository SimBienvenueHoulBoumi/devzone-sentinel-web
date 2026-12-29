import Link from "next/link";
import { ArrowRight, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { TONE_META, type StatusLevel } from "./tones";

// Props du compteur : libellé visible, valeur chiffrée, texte complémentaire pour lecteurs d'écran et mise en critique.
export interface StatProps {
  label: string;
  value: ReactNode;
  srDescription?: string;
  critical?: boolean;
  // Niveau du filet de tête ; absent, le bloc n'annonce aucun état.
  level?: StatusLevel;
  // Page qui détaille le chiffre.
  link?: { href: string; label: string };
}

// Indicateur chiffré, en carte : un libellé, une grande valeur, et une icône quand la valeur est critique.
// Pourquoi l'icône en plus de la couleur : le caractère critique doit se voir sans distinguer les couleurs.
// Pourquoi srDescription : « 3/5 » seul est ambigu à l'oral ; le texte complet n'est lu que par les lecteurs d'écran.
export function Stat({
  label,
  value,
  srDescription,
  critical = false,
  level,
  link,
}: StatProps) {
  return (
    <div
      className={`bg-paper flex h-full flex-col gap-1 border-t-4 px-4 py-4 sm:px-5 ${level ? TONE_META[level].ruleClass : "border-t-paper"}`}
    >
      <p className="text-muted text-sm font-medium">{label}</p>
      <p className="font-display flex items-center gap-2 text-2xl font-bold tabular-nums sm:text-3xl">
        {critical ? (
          <XCircle
            aria-hidden="true"
            size={24}
            className="text-critical shrink-0"
          />
        ) : null}
        <span className={critical ? "text-critical" : undefined}>{value}</span>
        {srDescription ? (
          <span className="sr-only">{srDescription}</span>
        ) : null}
      </p>
      {link ? (
        <Link
          href={link.href}
          className="text-signal-strong focus-visible:outline-signal mt-auto inline-flex w-fit items-center gap-1 pt-2 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {link.label}
          <ArrowRight aria-hidden="true" size={14} />
        </Link>
      ) : null}
    </div>
  );
}
