import type { HistoryEntry, HistoryRecord } from "@/models";
import {
  clusterPath,
  createBrowserApiClient,
  type ApiClient,
} from "@/services/http";

// Nombre d'entrées demandées par défaut : assez pour voir les réparations récentes sans charger tout l'historique.
export const DEFAULT_HISTORY_LIMIT = 100;

// Convertit la date RFC 3339 d'une entrée en Date ; l'ordre reçu (du plus récent au plus ancien) est conservé.
// Pourquoi garder l'ordre : l'API le fournit déjà, le retrier ici ne ferait que dupliquer une règle.
export function toHistoryRecord(entry: HistoryEntry): HistoryRecord {
  return { ...entry, time: new Date(entry.time) };
}

// Ne garde que les réparations d'une application ; l'ordre reçu est conservé.
// Filtre des réparations d'une application : défini dans les modèles, réexporté pour les appelants du service.
export { filterHistoryForApp } from "@/models";

// Lit GET /api/history?limit=N et convertit les dates.
// Pourquoi un client injectable : même choix que getApps (navigateur par défaut, serveur si besoin).
export async function getHistory(
  limit: number = DEFAULT_HISTORY_LIMIT,
  api: ApiClient = createBrowserApiClient(),
  cluster = "",
): Promise<HistoryRecord[]> {
  const entries = await api.get<HistoryEntry[]>(
    clusterPath(`/api/history?limit=${limit}`, cluster),
  );
  return entries.map(toHistoryRecord);
}
