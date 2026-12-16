import { createApiClient, type ApiClient } from "./api-client";

// Client pour le navigateur : base vide, donc /api sur la même origine.
// Aucun en-tête de groupes n'est ajouté : c'est le proxy amont qui authentifie la requête.
export function createBrowserApiClient(): ApiClient {
  return createApiClient({ baseUrl: "" });
}
