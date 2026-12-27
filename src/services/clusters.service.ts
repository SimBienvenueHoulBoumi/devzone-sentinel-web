import type {
  Cluster,
  ClusterRegistration,
  ClusterRegistrationRequest,
  ClusterRegistrationResponse,
  ConfigRepo,
} from "@/models";
import { createBrowserApiClient, type ApiClient } from "@/services/http";

// Convertit l'échéance RFC 3339 reçue en Date, pour que l'interface puisse la formater et la comparer.
// Pourquoi ici : la conversion est une règle de données, testable sans rendu.
export function toClusterRegistration(
  response: ClusterRegistrationResponse,
): ClusterRegistration {
  return { ...response, expiresAt: new Date(response.expiresAt) };
}

// Demande une commande d'installation d'agent (POST /api/clusters/registrations, superadmin).
// Le jeton renvoyé ne doit jamais être conservé au-delà de l'écran qui l'affiche.
// Corps du dépôt : valeurs nettoyées, branche et chemin vides omis (l'outil applique main et .).
function toConfigRepoBody(repo: ConfigRepo): ConfigRepo {
  const branch = repo.branch?.trim();
  const path = repo.path?.trim();
  const credentialFile = repo.credentialFile?.trim();
  return {
    url: repo.url.trim(),
    ...(branch ? { branch } : {}),
    ...(path ? { path } : {}),
    ...(repo.appNamespaces?.length
      ? { appNamespaces: repo.appNamespaces }
      : {}),
    ...(repo.access && credentialFile
      ? {
          access: repo.access,
          credentialFile,
          ...(repo.credsPrefix ? { credsPrefix: repo.credsPrefix } : {}),
        }
      : {}),
  };
}

export async function createRegistration(
  request: ClusterRegistrationRequest,
  api: ApiClient = createBrowserApiClient(),
): Promise<ClusterRegistration> {
  const response = await api.post<ClusterRegistrationResponse>(
    "/api/clusters/registrations",
    {
      name: request.name.trim(),
      environment: request.environment,
      ...(request.configRepo
        ? { configRepo: toConfigRepoBody(request.configRepo) }
        : {}),
    },
  );
  return toClusterRegistration(response);
}

// Garde les clusters enregistrés. Pourquoi : pour un superadmin, la liste commence par le cluster courant de la
// console, d'une autre forme (sans id ni état, docs/api.md de devzone-sentinel).
export function registeredClusters(entries: unknown[]): Cluster[] {
  return entries.filter(
    (entry): entry is Cluster =>
      typeof entry === "object" &&
      entry !== null &&
      typeof (entry as Cluster).id === "string" &&
      typeof (entry as Cluster).status === "string",
  );
}

// Lit la liste des clusters enregistrés (GET /api/clusters) : état, dernier contact et version.
export async function getClusters(
  api: ApiClient = createBrowserApiClient(),
): Promise<Cluster[]> {
  return registeredClusters(await api.get<unknown[]>("/api/clusters"));
}
