import {
  BASE_ENTRY_POINTS,
  type BaseService,
  type Cluster,
  type Link,
  moduleProgress,
} from "@/models";
import { registeredClusters } from "@/services/clusters.service";
import { createServerApiClient } from "@/services/http/server";

// Modules du socle des clusters connectés, avec leur avancement et leur adresse, triés par cluster puis module.
export function toBaseServices(clusters: Cluster[]): BaseService[] {
  const out: BaseService[] = [];
  for (const cluster of clusters) {
    if (cluster.status !== "connected") {
      continue;
    }
    for (const status of cluster.base?.modules ?? []) {
      // Même avancement que le tiroir du cluster (moduleProgress).
      out.push({
        clusterId: cluster.id,
        clusterName: cluster.name,
        module: status.name,
        progress: moduleProgress(status),
        url: status.url,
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
  return toBaseServices(
    registeredClusters(await api.get<unknown[]>("/api/clusters")),
  );
}

// Adresse comparable : sans barre finale ni paramètres ; une adresse illisible reste telle quelle.
function sameAddress(url: string): string {
  try {
    const { origin, pathname } = new URL(url);
    return origin + pathname.replace(/\/+$/, "");
  } catch {
    return url;
  }
}

// Retire les services du socle déjà présents parmi les liens : le lien dit en plus si l'utilisateur peut l'ouvrir.
// Un service en veille reste : le lien seul ne dirait pas pourquoi il ne répond pas.
export function withoutLinkedServices(
  services: BaseService[],
  links: Link[],
): BaseService[] {
  const linked = new Set(links.map((link) => sameAddress(link.url)));
  return services.filter(
    (s) => s.progress === "asleep" || !s.url || !linked.has(sameAddress(s.url)),
  );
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
