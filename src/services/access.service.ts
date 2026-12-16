import type { Me } from "@/models";
import { createServerApiClient } from "@/services/http/server";

// Droits utiles à l'interface : seuls les champs d'affichage sont exposés.
export type Access = Pick<Me, "canPortal" | "canSupervise">;

// Lit les droits de l'appelant via GET /api/me (toujours 200 côté API, même sans groupe).
// Les droits restent vérifiés par l'API : ce résultat ne sert qu'à afficher la navigation.
export async function getAccess(): Promise<Access> {
  const api = await createServerApiClient();
  const me = await api.get<Me>("/api/me");
  return { canPortal: me.canPortal, canSupervise: me.canSupervise };
}
