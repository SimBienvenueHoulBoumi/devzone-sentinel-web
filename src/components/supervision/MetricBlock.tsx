import type { ReactNode } from "react";
import { Alert } from "@/components/ui";
import { Loading } from "@/components/common";
import { useI18n } from "@/i18n/provider";

// État minimal d'une donnée à afficher : valeur reçue (ou null) et erreur de la dernière tentative.
// Pourquoi une forme structurelle : tout état de rafraîchissement la respecte sans que le composant dépende d'un hook.
export interface MetricBlockState<T> {
  data: T | null;
  error: Error | null;
}

// Props du bloc : état de la donnée, libellé lu par les lecteurs d'écran, et rendu du contenu quand il est là.
export interface MetricBlockProps<T> {
  state: MetricBlockState<T>;
  label: string;
  children: (data: T) => ReactNode;
}

// Affiche le contenu d'une mesure quand elle est là, un message si elle a échoué, un chargement sinon.
// Pourquoi par bloc : une donnée absente n'empêche pas d'afficher les autres panneaux de la page.
export function MetricBlock<T>({
  state,
  label,
  children,
}: MetricBlockProps<T>) {
  const { t } = useI18n();
  if (state.data !== null) {
    return <>{children(state.data)}</>;
  }
  if (state.error) {
    return (
      <Alert level="critical" title={t("supervision.unavailable", { label })}>
        {t("supervision.unavailableText")}
      </Alert>
    );
  }
  return <Loading label={t("supervision.loadingLabel", { label })} />;
}
