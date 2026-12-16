import { Alert } from "@/components/ui";

// Page affichée quand l'API refuse l'accès (403) : message explicite, sans détail technique.
// Pourquoi une alerte d'avertissement : le refus est une situation attendue, pas une panne.
export function AccessDenied() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Accès refusé</h1>
      <Alert level="warning" title="Droits insuffisants">
        Vous n&apos;avez pas les droits nécessaires pour consulter cette page.
      </Alert>
    </section>
  );
}
