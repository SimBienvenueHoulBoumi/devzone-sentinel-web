import { computePlatformStatus } from "@/models/platform-level";
import type { AppState, PlatformStatus } from "@/models";
import { ApiError, ForbiddenError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";

// Valeur de repli : sans droit ou sans lecture possible, aucun état n'est affiché.
// Les types sont dans models : les composants d'affichage les reçoivent sans importer ce service.
export const UNKNOWN_PLATFORM_STATUS: PlatformStatus = {
  level: "unknown",
  unhealthyCount: 0,
  total: 0,
};

// Lit GET /api/apps et en déduit l'état global.
// Pourquoi 403 → unknown : l'utilisateur n'a pas le droit de voir la supervision, la pastille ne doit rien révéler.
// Pourquoi une autre erreur d'API → critical : si l'état ne peut pas être lu, la plateforme doit être considérée comme à risque.
// Les erreurs qui ne viennent pas de l'API (configuration, Next) remontent à l'appelant.
export async function getPlatformStatus(): Promise<PlatformStatus> {
  try {
    const api = await createServerApiClient();
    const apps = await api.get<AppState[]>("/api/apps");
    return computePlatformStatus(apps);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return UNKNOWN_PLATFORM_STATUS;
    }
    if (error instanceof ApiError) {
      return { level: "critical", unhealthyCount: 0, total: 0 };
    }
    throw error;
  }
}
