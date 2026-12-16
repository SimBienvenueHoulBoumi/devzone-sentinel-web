import type { AppState, PlatformLevel, PlatformStatus } from "@/models";
import { ApiError, ForbiddenError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";

// Valeur de repli : sans droit ou sans lecture possible, aucun état n'est affiché.
// Les types sont dans models : les composants d'affichage les reçoivent sans importer ce service.
export const UNKNOWN_PLATFORM_STATUS: PlatformStatus = {
  level: "unknown",
  unhealthyCount: 0,
  total: 0,
};

// Seuil à partir duquel plusieurs défauts simultanés font passer la plateforme en critique.
// Pourquoi 3 : un défaut isolé reste un avertissement, une panne répandue ne doit pas passer inaperçue.
export const CRITICAL_UNHEALTHY_THRESHOLD = 3;

// Calcule le niveau global à partir de l'état de chaque application (règle pure, sans appel réseau).
// Pourquoi pure : la règle se teste sans API, et reste identique quel que soit le point d'appel.
export function computePlatformStatus(apps: AppState[]): PlatformStatus {
  const total = apps.length;
  const unhealthyCount = apps.filter((app) => !app.healthy).length;

  let level: PlatformLevel = "healthy";
  if (unhealthyCount >= CRITICAL_UNHEALTHY_THRESHOLD) {
    level = "critical";
  } else if (unhealthyCount > 0) {
    level = "warning";
  }
  return { level, unhealthyCount, total };
}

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
