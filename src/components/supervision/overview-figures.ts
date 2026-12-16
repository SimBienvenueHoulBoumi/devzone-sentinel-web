import type { FlashbarItem } from "@/components/ui";
import type { AppState, MetricSeries, PlatformEventRecord } from "@/models";
import { openSaturations } from "./event-format";
import { latestValue } from "./metrics-format";

// Nombre d'applications en erreur montrées dans le tableau court de la vue d'ensemble.
// Pourquoi 5 : assez pour repérer une panne, sans remplacer la vue complète des applications.
export const OVERVIEW_ERROR_ROWS = 5;

// Nombre d'événements montrés dans le fil de la vue d'ensemble.
// Pourquoi 10 : les plus récents suffisent pour un coup d'œil ; le détail reste sur la page Événements.
export const OVERVIEW_EVENT_ROWS = 10;

// Chiffres clés des applications : total, saines, en erreur et réparations de la dernière heure.
// Pourquoi un objet : les quatre valeurs se calculent ensemble, à partir d'une seule liste.
export interface AppFigures {
  total: number;
  healthy: number;
  unhealthy: number;
  repairsLastHour: number;
}

// Calcule les chiffres clés à partir de l'état des applications.
// Pourquoi une fonction pure : les chiffres se vérifient sans rendu, et la vue n'a aucun calcul à faire.
export function computeAppFigures(
  apps: Pick<AppState, "healthy" | "repairsLastHour">[],
): AppFigures {
  const healthy = apps.filter((app) => app.healthy).length;
  return {
    total: apps.length,
    healthy,
    unhealthy: apps.length - healthy,
    repairsLastHour: apps.reduce((sum, app) => sum + app.repairsLastHour, 0),
  };
}

// Applications en erreur, dans l'ordre reçu : le service les place déjà en tête de liste.
// Pourquoi filtrer ici : le tableau court et le décompte doivent partir du même critère.
export function unhealthyApps<T extends Pick<AppState, "healthy">>(
  apps: T[],
): T[] {
  return apps.filter((app) => !app.healthy);
}

// Valeur de la ressource la plus sollicitée parmi les nœuds, ou null si aucune série n'a de valeur.
// Pourquoi le pic et non la moyenne : une jauge doit signaler un nœud tendu, même si les autres sont au repos.
export function peakPercent(series: MetricSeries[]): number | null {
  const values = series
    .map(latestValue)
    .filter((value): value is number => value !== null);
  return values.length === 0 ? null : Math.max(...values);
}

// Date la plus récente parmi celles reçues, ignorant les absences ; sert à l'heure de mise à jour de l'en-tête.
// Pourquoi la plus récente : l'en-tête doit dire à quel point la vue est fraîche, toutes sources confondues.
export function latestDate(dates: (Date | null)[]): Date | null {
  const present = dates.filter((date): date is Date => date !== null);
  if (present.length === 0) {
    return null;
  }
  return new Date(Math.max(...present.map((date) => date.getTime())));
}

// Alertes en cours : nœuds saturés (début reçu sans fin) et applications en erreur, chacune liée à sa vue.
// Pourquoi lier chaque alerte : l'opérateur doit pouvoir passer du constat à la page qui permet d'agir.
export function buildOverviewAlerts(
  unhealthyCount: number,
  events: PlatformEventRecord[],
): FlashbarItem[] {
  const alerts: FlashbarItem[] = [];

  const saturated = openSaturations(events);
  if (saturated.length > 0) {
    const plural = saturated.length > 1;
    alerts.push({
      id: "saturation",
      level: "critical",
      title: plural ? "Nœuds saturés" : "Nœud saturé",
      message: `${saturated.join(", ")} ${plural ? "sont saturés" : "est saturé"}, sans événement de fin reçu.`,
      link: { href: "/supervision/ressources", label: "Voir les ressources" },
    });
  }

  if (unhealthyCount > 0) {
    const plural = unhealthyCount > 1;
    alerts.push({
      id: "unhealthy",
      level: "critical",
      title: "Applications en erreur",
      message: `${unhealthyCount} application${plural ? "s" : ""} ne répond${plural ? "ent" : ""} pas correctement.`,
      link: {
        href: "/supervision/applications",
        label: "Voir les applications",
      },
    });
  }

  return alerts;
}
