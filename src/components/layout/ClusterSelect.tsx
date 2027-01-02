import { useId } from "react";
import { useI18n } from "@/i18n/provider";
import type { Cluster } from "@/models";

// Valeur de l'entrée qui mène à la connexion d'un autre cluster ; les identifiants n'ont jamais d'espace.
const CONNECT = "connect another";

// Props du choix du cluster : ceux qui sont enregistrés, celui qui est géré, et les deux actions.
export interface ClusterSelectProps {
  clusters: Cluster[];
  chosenId: string;
  onChoose: (id: string) => void;
  onConnect: () => void;
  // Vrai dans le tiroir clair du téléphone ; faux sur le bandeau sombre.
  onPaper?: boolean;
}

// Choix du cluster géré par la console, avec l'état de ceux qui ne sont pas connectés.
export function ClusterSelect({
  clusters,
  chosenId,
  onChoose,
  onConnect,
  onPaper = false,
}: ClusterSelectProps) {
  const { t } = useI18n();
  const id = useId();
  return (
    <>
      <label htmlFor={id} className={onPaper ? "text-sm" : "sr-only"}>
        {t("topbar.cluster")}
      </label>
      <select
        id={id}
        value={chosenId}
        onChange={(event) =>
          event.target.value === CONNECT
            ? onConnect()
            : onChoose(event.target.value)
        }
        className={
          onPaper
            ? "border-line bg-surface focus-visible:outline-signal mt-1 h-10 w-full rounded-md border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
            : "border-paper/25 bg-lagoon text-lagoon-ink focus-visible:outline-beacon h-6 max-w-48 border-l pl-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
        }
      >
        {clusters.map(({ id: value, name, status }) => (
          <option key={value} value={value}>
            {status === "connected"
              ? name
              : t("topbar.clusterState", {
                  name,
                  state: t(`topbar.clusterStates.${status}`),
                })}
          </option>
        ))}
        <option value={CONNECT}>{t("topbar.connectCluster")}</option>
      </select>
    </>
  );
}
