import "server-only";
import { headers } from "next/headers";
import { connection } from "next/server";
import { createApiClient, type ApiClient } from "./api-client";

// Nom d'en-tête par défaut des groupes, utilisé si GROUPS_HEADER n'est pas défini.
const DEFAULT_GROUPS_HEADER = "X-Auth-Request-Groups";

// Client côté serveur : relaie l'en-tête des groupes reçu de l'authentification amont.
// Pourquoi `server-only` : ce module lit les en-têtes de la requête et ne doit jamais entrer dans un bundle client.
export async function createServerApiClient(): Promise<ApiClient> {
  // Pourquoi connection() en tête : sans requête réelle, le build figerait la page avec les droits de repli.
  // L'appel force le rendu à la requête, même si la configuration manque et que headers() n'est pas atteint.
  await connection();

  const baseUrl = process.env.SENTINEL_API_URL;
  if (!baseUrl) {
    // Échouer tôt et clairement vaut mieux qu'une requête vers une URL vide.
    throw new Error(
      "SENTINEL_API_URL n'est pas défini : impossible de joindre l'API sentinel.",
    );
  }

  const groupsHeader = process.env.GROUPS_HEADER || DEFAULT_GROUPS_HEADER;
  const requestHeaders = await headers();
  return createApiClient({
    baseUrl,
    groupsHeader,
    groups: requestHeaders.get(groupsHeader),
  });
}
