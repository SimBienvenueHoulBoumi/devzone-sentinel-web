import { XCircle } from "lucide-react";
import type { ReactNode } from "react";

// Props du compteur : libellé visible, valeur chiffrée, texte complémentaire pour lecteurs d'écran et mise en critique.
export interface StatProps {
  label: string;
  value: ReactNode;
  srDescription?: string;
  critical?: boolean;
}

// Indicateur chiffré : un libellé, une grande valeur, et une icône quand la valeur est critique.
// Pourquoi l'icône en plus de la couleur : le caractère critique doit se voir sans distinguer les couleurs.
// Pourquoi srDescription : « 3/5 » seul est ambigu à l'oral ; le texte complet n'est lu que par les lecteurs d'écran.
export function Stat({
  label,
  value,
  srDescription,
  critical = false,
}: StatProps) {
  return (
    <div
      className={`border-line/80 bg-paper relative flex flex-col gap-1 overflow-hidden rounded-xl border p-4 pt-5 shadow-[0_1px_2px_rgb(11_61_66/0.04),0_6px_20px_rgb(11_61_66/0.06)]`}
    >
      {/* Barre d'accent : rouge critique pour une valeur critique, sarcelle sinon. */}
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 ${critical ? "bg-critical" : "bg-signal"}`}
      />
      <p className="text-muted text-sm font-medium">{label}</p>
      <p className="flex items-center gap-2 text-3xl font-semibold tabular-nums">
        {critical ? (
          <XCircle
            aria-hidden="true"
            size={24}
            className="text-critical shrink-0"
          />
        ) : null}
        <span className={critical ? "text-critical" : "text-signal-strong"}>
          {value}
        </span>
        {srDescription ? (
          <span className="sr-only">{srDescription}</span>
        ) : null}
      </p>
    </div>
  );
}
