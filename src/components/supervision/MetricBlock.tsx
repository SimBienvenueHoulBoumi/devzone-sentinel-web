import type { ReactNode } from "react";
import { Alert } from "@/components/ui";
import { Loading } from "@/components/common";

// Props du bloc de mesure : état de la lecture (données, erreur), libellé et rendu des données reçues.
// Pourquoi une forme structurelle : le composant ne dépend pas du hook, seulement de ce qu'il affiche.
export interface MetricBlockProps<T> {
  state: { data: T | null; error: Error | null };
  label: string;
  children: (data: T) => ReactNode;
}

// Affiche le contenu d'une mesure quand elle est là, un message si elle a échoué, un chargement sinon.
// Pourquoi par bloc : une métrique absente n'empêche pas d'afficher les autres.
export function MetricBlock<T>({
  state,
  label,
  children,
}: MetricBlockProps<T>) {
  if (state.data !== null) {
    return <>{children(state.data)}</>;
  }
  if (state.error) {
    return (
      <Alert level="critical" title={`${label} : indisponible`}>
        Les mesures ne peuvent pas être lues pour le moment. Réessayez plus
        tard.
      </Alert>
    );
  }
  return <Loading label={`Chargement : ${label}`} />;
}
