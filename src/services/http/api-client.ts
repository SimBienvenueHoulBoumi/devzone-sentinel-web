import { ApiError, ForbiddenError, NotFoundError } from "./errors";

// Configuration d'un client : base d'URL et, côté serveur, le relais des groupes de l'utilisateur.
export interface ApiClientOptions {
  baseUrl: string;
  // Nom de l'en-tête à relayer vers l'API (ex. celui configuré par GROUPS_HEADER).
  groupsHeader?: string;
  // Valeur brute de l'en-tête des groupes reçu par l'application ; absente ou vide, rien n'est relayé.
  groups?: string | null;
}

// Client minimal : seul GET est nécessaire pour l'instant, la réponse JSON est typée par l'appelant.
export interface ApiClient {
  get<T>(path: string): Promise<T>;
}

// Crée un client HTTP ; le fetch global n'est appelé qu'ici (règle ESLint de la couche http).
// Pourquoi `cache: "no-store"` : les droits ne doivent jamais être servis depuis un cache partagé.
export function createApiClient(options: ApiClientOptions): ApiClient {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const headers: Record<string, string> = {};
  if (options.groupsHeader && options.groups) {
    headers[options.groupsHeader] = options.groups;
  }

  return {
    async get<T>(path: string): Promise<T> {
      let response: Response;
      try {
        response = await fetch(`${baseUrl}${path}`, {
          method: "GET",
          headers,
          cache: "no-store",
        });
      } catch {
        // Échec réseau : aucun statut HTTP, on le signale comme ApiError de statut 0.
        throw new ApiError(0, "API injoignable");
      }

      if (response.status === 401 || response.status === 403) {
        throw new ForbiddenError(response.status);
      }
      if (response.status === 404) {
        throw new NotFoundError();
      }
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `Erreur de l'API (HTTP ${response.status})`,
        );
      }
      return (await response.json()) as T;
    },
  };
}
