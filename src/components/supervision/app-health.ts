import type { AppState } from "@/models";

// Nombre de problèmes montrés à l'Accueil.
// Pourquoi 3 : l'Accueil dit par quoi commencer, la liste complète est dans la page Santé.
export const HOME_ANOMALY_ROWS = 3;

// Applications en erreur, dans l'ordre reçu : le service les place déjà en tête de liste.
// Pourquoi filtrer ici : la liste courte et le décompte doivent partir du même critère.
export function unhealthyApps<T extends Pick<AppState, "healthy">>(
  apps: T[],
): T[] {
  return apps.filter((app) => !app.healthy);
}

// Compteurs de l'Accueil : applications saines, total et en erreur.
export interface HealthCounts {
  healthy: number;
  total: number;
  unhealthy: number;
}

// Décompte de la santé des applications ; renvoie zéro partout pour une liste vide.
// Pourquoi unhealthyApps : le compteur d'erreurs et la liste courte partagent le même critère.
export function healthCounts<T extends Pick<AppState, "healthy">>(
  apps: T[],
): HealthCounts {
  const unhealthy = unhealthyApps(apps).length;
  return { healthy: apps.length - unhealthy, total: apps.length, unhealthy };
}
