import type { AppState, SupervisedApp } from "@/models";
import { createBrowserApiClient, type ApiClient } from "@/services/http";

// Ordre d'affichage : les applications en erreur d'abord, puis par namespace et par nom.
// Pourquoi les erreurs en tête : une panne doit être visible sans avoir à chercher dans la liste.
// Pourquoi localeCompare en "fr" : le tri suit la langue de l'interface, accents compris.
export function compareApps(a: AppState, b: AppState): number {
  if (a.healthy !== b.healthy) {
    return a.healthy ? 1 : -1;
  }
  return (
    a.namespace.localeCompare(b.namespace, "fr") ||
    a.name.localeCompare(b.name, "fr")
  );
}

// Convertit la date RFC 3339 reçue en Date, pour que l'interface puisse la formater et la comparer.
// Pourquoi ici et non dans l'interface : la conversion est une règle de données, testable sans rendu.
export function toSupervisedApp(app: AppState): SupervisedApp {
  return { ...app, since: new Date(app.since) };
}

// Lit GET /api/apps, trie et convertit les dates.
// Pourquoi un client injectable : le navigateur utilise le client par défaut (même origine, /api) ;
// un appel côté serveur passe le client serveur, qui relaie les groupes de l'utilisateur.
// Une 403 remonte telle quelle (ForbiddenError) : l'interface arrête alors le rafraîchissement.
export async function getApps(
  api: ApiClient = createBrowserApiClient(),
): Promise<SupervisedApp[]> {
  const apps = await api.get<AppState[]>("/api/apps");
  // Pourquoi copier : le tableau reçu ne doit pas être trié sur place.
  return [...apps].sort(compareApps).map(toSupervisedApp);
}
