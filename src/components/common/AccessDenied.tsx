// Page affichée quand l'API refuse l'accès (403) : message explicite, sans détail technique.
export function AccessDenied() {
  return (
    <section className="p-8">
      <h1 className="text-3xl font-semibold">Accès refusé</h1>
      <p className="mt-4 text-neutral-600">
        Vous n&apos;avez pas les droits nécessaires pour consulter cette page.
      </p>
    </section>
  );
}
