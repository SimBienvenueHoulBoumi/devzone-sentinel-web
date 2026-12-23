import {
  ApiError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type FieldError,
} from "./errors";

// Configuration d'un client : base d'URL et, côté serveur, le relais des groupes de l'utilisateur.
export interface ApiClientOptions {
  baseUrl: string;
  // Nom de l'en-tête à relayer vers l'API (ex. celui configuré par GROUPS_HEADER).
  groupsHeader?: string;
  // Valeur brute de l'en-tête des groupes reçu par l'application ; absente ou vide, rien n'est relayé.
  groups?: string | null;
}

// Client HTTP : GET pour les lectures, POST (corps JSON) pour les créations, PUT pour les mises à jour ;
// la réponse JSON est typée par l'appelant.
export interface ApiClient {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body: unknown): Promise<T>;
  put<T>(path: string, body: unknown): Promise<T>;
  patch<T>(path: string, body: unknown): Promise<T>;
  delete<T>(path: string): Promise<T>;
}

// Crée un client HTTP ; le fetch global n'est appelé qu'ici (règle ESLint de la couche http).
// Pourquoi `cache: "no-store"` : les droits ne doivent jamais être servis depuis un cache partagé.
export function createApiClient(options: ApiClientOptions): ApiClient {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const headers: Record<string, string> = {};
  if (options.groupsHeader && options.groups) {
    headers[options.groupsHeader] = options.groups;
  }

  // Envoie une requête et applique les mêmes règles d'erreur à toutes les méthodes.
  async function send<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method,
        headers:
          body === undefined
            ? headers
            : { ...headers, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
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
    if (response.status === 422) {
      // Pourquoi lire le corps : il porte les champs fautifs, à afficher sous chaque champ du formulaire.
      const body = (await response.json().catch(() => ({}))) as {
        fields?: FieldError[];
      };
      throw new ValidationError(body.fields ?? []);
    }
    if (!response.ok) {
      // Pourquoi lire le corps : son code distingue les refus d'un même statut (409 du bootstrap, par exemple).
      const body = (await response.json().catch(() => ({}))) as {
        error?: unknown;
      };
      throw new ApiError(
        response.status,
        `API error (HTTP ${response.status})`,
        typeof body.error === "string" ? body.error : undefined,
      );
    }
    // 204 (suppression) : aucun corps à lire.
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  return {
    get<T>(path: string): Promise<T> {
      return send<T>("GET", path);
    },
    post<T>(path: string, body: unknown): Promise<T> {
      return send<T>("POST", path, body);
    },
    put<T>(path: string, body: unknown): Promise<T> {
      return send<T>("PUT", path, body);
    },
    patch<T>(path: string, body: unknown): Promise<T> {
      return send<T>("PATCH", path, body);
    },
    delete<T>(path: string): Promise<T> {
      return send<T>("DELETE", path);
    },
  };
}
