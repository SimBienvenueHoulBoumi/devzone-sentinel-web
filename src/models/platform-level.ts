import type { AppState, PlatformLevel, PlatformStatus } from ".";

// Seuil à partir duquel plusieurs défauts simultanés font passer la plateforme en critique.
// Pourquoi 3 : un défaut isolé reste un avertissement, une panne répandue ne doit pas passer inaperçue.
export const CRITICAL_UNHEALTHY_THRESHOLD = 3;

// Calcule le niveau global à partir de l'état de chaque application (règle pure, sans appel réseau).
// Pourquoi pure : la règle se teste sans API, et reste identique quel que soit le point d'appel.
export function computePlatformStatus(
  apps: Pick<AppState, "healthy">[],
): PlatformStatus {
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
