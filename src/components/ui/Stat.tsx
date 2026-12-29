import { XCircle } from "lucide-react";
import type { ReactNode } from "react";

// Props du compteur : libellé visible, valeur chiffrée, texte complémentaire pour lecteurs d'écran et mise en critique.
export interface StatProps {
  label: string;
  value: ReactNode;
  srDescription?: string;
  critical?: boolean;
}

// Indicateur chiffré, en carte : un libellé, une grande valeur, et une icône quand la valeur est critique.
// Pourquoi l'icône en plus de la couleur : le caractère critique doit se voir sans distinguer les couleurs.
// Pourquoi srDescription : « 3/5 » seul est ambigu à l'oral ; le texte complet n'est lu que par les lecteurs d'écran.
export function Stat({
  label,
  value,
  srDescription,
  critical = false,
}: StatProps) {
  return (
    <div className="border-line bg-paper flex flex-col gap-1 rounded-lg border px-5 py-4">
      <p className="text-muted text-sm font-medium">{label}</p>
      <p className="font-display flex items-center gap-2 text-3xl font-semibold tabular-nums">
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
    </div>
  );
}
