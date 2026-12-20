import { ApiError, ForbiddenError, NotFoundError } from "@/services/http";

// Maps a GET failure to the message shown in place of the report.
export function loadFailureMessage(error: unknown): string {
  if (error instanceof ForbiddenError) {
    return "Accès refusé : l’audit de ce cluster n’est pas accessible.";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "Le cluster est injoignable ou l’audit est indisponible pour le moment.";
  }
  return "Le dernier audit n’a pas pu être chargé. Réessayez plus tard.";
}

// Maps a POST or polling failure to the message shown under the launch action.
export function launchFailureMessage(error: unknown): string {
  if (error instanceof ForbiddenError) {
    return "Le lancement d’un audit est réservé au superadmin.";
  }
  if (error instanceof NotFoundError) {
    return "Ce cluster est inconnu.";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "Le cluster est injoignable : aucun agent connecté ou plateforme indisponible. Réessayez quand le cluster sera connecté.";
  }
  return "L’audit n’a pas pu être lancé. Réessayez plus tard.";
}
