import { BASE_ENTRY_POINTS, type BaseService, type Cluster } from "@/models";
import { createServerApiClient } from "@/services/http/server";

// Garde les modules opérationnels (synchronisés et sains) des clusters connectés, triés par cluster puis module.
export function toBaseServices(clusters: Cluster[]): BaseService[] {
  const out: BaseService[] = [];
  for (const cluster of clusters) {
    if (cluster.status !== "connected") {
      continue;
    }
    for (const status of cluster.base?.modules ?? []) {
      // Même règle que l'état « Opérationnel » du tiroir : synchronisé et sain pour Argo CD.
      if (status.sync !== "Synced" || status.health !== "Healthy") {
        continue;
      }
      out.push({
        clusterId: cluster.id,
        clusterName: cluster.name,
        module: status.name,
        entry: BASE_ENTRY_POINTS[status.name],
      });
    }
  }
  return out.sort(
    (a, b) =>
      a.clusterName.localeCompare(b.clusterName, "fr") ||
      a.module.localeCompare(b.module, "fr"),
  );
}

// Lit les clusters (GET /api/clusters) côté serveur et en tire les services du socle.
export async function getBaseServices(): Promise<BaseService[]> {
  const api = await createServerApiClient();
  return toBaseServices(await api.get<Cluster[]>("/api/clusters"));
}

// Filtre par texte sur le module ou le cluster, comme la recherche des liens.
export function filterBaseServices(
  services: BaseService[],
  query: string,
): BaseService[] {
  const q = query.trim().toLocaleLowerCase("fr");
  if (!q) {
    return services;
  }
  return services.filter(
    (s) =>
      s.module.toLocaleLowerCase("fr").includes(q) ||
      s.clusterName.toLocaleLowerCase("fr").includes(q),
  );
}
