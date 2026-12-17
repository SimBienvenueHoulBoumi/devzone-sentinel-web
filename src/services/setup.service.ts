import type { SetupStatus } from "@/models";
import { createBrowserApiClient, type ApiClient } from "@/services/http";

// Lit GET /api/setup : vrai dès qu'au moins un cluster est connecté.
// Pourquoi un client injectable : la garde de rendu passe le client serveur (droits relayés) ;
// l'écran d'attente utilise le client du navigateur, par défaut.
export async function getSetupStatus(
  api: ApiClient = createBrowserApiClient(),
): Promise<SetupStatus> {
  return api.get<SetupStatus>("/api/setup");
}
