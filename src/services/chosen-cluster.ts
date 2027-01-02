import type { Cluster } from "@/models";

// Cookie du choix : identifiant du cluster montré dans ce navigateur, vide pour celui de la console.
export const CHOSEN_CLUSTER_KEY = "devzone.cluster";

// Un identifiant attendu de l'API ; toute autre valeur du cookie vaut « pas de choix ».
export function parseChosenCluster(value: string | undefined): string {
  return value && /^[\w-]{1,128}$/.test(value) ? value : "";
}

// Cluster que la console gère, d'après le choix de l'utilisateur.
export interface ChosenCluster {
  cluster: Cluster | null;
  // Vrai si les liens, les applications et les mesures de la console viennent de lui.
  own: boolean;
  // Vrai si le cluster choisi n'est plus enregistré : un autre est montré à sa place, et la console le dit.
  lost: boolean;
}

// Cluster qui héberge la console ; à défaut d'être désigné (plateforme plus ancienne), le seul enregistré.
export function ownCluster(clusters: Cluster[]): Cluster | undefined {
  return (
    clusters.find((entry) => entry.current) ??
    (clusters.length === 1 ? clusters[0] : undefined)
  );
}

// Cluster choisi, même injoignable ; sans choix, celui de la console, puis le premier connecté.
// Pourquoi ne jamais passer seul à un autre : une action partirait sur un cluster que l'utilisateur n'a pas choisi.
export function chosenCluster(
  clusters: Cluster[],
  chosenId: string,
): ChosenCluster {
  const own = ownCluster(clusters);
  const wanted = clusters.find((entry) => entry.id === chosenId);
  const cluster =
    wanted ??
    own ??
    clusters.find((entry) => entry.status === "connected") ??
    clusters[0] ??
    null;
  return {
    cluster,
    own: cluster !== null && cluster === own,
    lost: chosenId !== "" && !wanted && clusters.length > 0,
  };
}
