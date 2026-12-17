import type { AppState } from "@/models";

// Nombre d'applications en anomalie montrées dans le tableau court de l'Accueil.
// Pourquoi 5 : assez pour repérer une panne, sans remplacer la page Applications.
export const HOME_ANOMALY_ROWS = 5;

// Applications en erreur, dans l'ordre reçu : le service les place déjà en tête de liste.
// Pourquoi filtrer ici : le tableau court et le décompte doivent partir du même critère.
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
// Pourquoi unhealthyApps : le compteur d'erreurs et le tableau court partagent le même critère.
export function healthCounts<T extends Pick<AppState, "healthy">>(
  apps: T[],
): HealthCounts {
  const unhealthy = unhealthyApps(apps).length;
  return { healthy: apps.length - unhealthy, total: apps.length, unhealthy };
}
