import "server-only";
import { cookies } from "next/headers";
import { CHOSEN_CLUSTER_KEY, parseChosenCluster } from "./chosen-cluster";

// Cluster choisi dans ce navigateur, lu pour préparer la page ; vide sans choix.
export async function readChosenCluster(): Promise<string> {
  return parseChosenCluster((await cookies()).get(CHOSEN_CLUSTER_KEY)?.value);
}
