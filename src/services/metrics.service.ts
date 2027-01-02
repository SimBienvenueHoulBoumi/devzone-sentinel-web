import type { MetricsQuery, MetricsResponse } from "@/models";
import {
  clusterPath,
  createBrowserApiClient,
  type ApiClient,
} from "@/services/http";

// Lit GET /api/metrics avec les paramètres validés par l'API (metric, scope, name facultatif, range, step).
// Pourquoi construire la requête par URLSearchParams : les valeurs sont encodées une seule fois, sans erreur de concaténation.
// Pourquoi name omis quand il est absent : sans lui, l'API renvoie toutes les séries de la portée demandée.
export async function getMetrics(
  query: MetricsQuery,
  api: ApiClient = createBrowserApiClient(),
  cluster = "",
): Promise<MetricsResponse> {
  const params = new URLSearchParams({
    metric: query.metric,
    scope: query.scope,
    range: query.range,
    step: query.step,
  });
  if (query.name) {
    params.set("name", query.name);
  }
  return api.get<MetricsResponse>(
    clusterPath(`/api/metrics?${params.toString()}`, cluster),
  );
}
