import type {
  Cluster,
  ClusterRegistration,
  ClusterRegistrationRequest,
  ClusterRegistrationResponse,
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
export async function createRegistration(
  request: ClusterRegistrationRequest,
  api: ApiClient = createBrowserApiClient(),
): Promise<ClusterRegistration> {
  const response = await api.post<ClusterRegistrationResponse>(
    "/api/clusters/registrations",
    { name: request.name.trim(), environment: request.environment },
  );
  return toClusterRegistration(response);
}

// Lit la liste des clusters (GET /api/clusters) : état, dernier contact et version.
export async function getClusters(
  api: ApiClient = createBrowserApiClient(),
): Promise<Cluster[]> {
  return api.get<Cluster[]>("/api/clusters");
}
