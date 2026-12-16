// Props du message d'erreur : un texte lisible pour l'utilisateur, jamais une trace technique.
export interface ErrorMessageProps {
  message?: string;
}

// Erreur non liée aux droits : annoncée aux lecteurs d'écran via role="alert".
export function ErrorMessage({
  message = "Une erreur est survenue. Réessayez plus tard.",
}: ErrorMessageProps) {
  return (
    <section role="alert" className="p-8">
      <h1 className="text-3xl font-semibold">Erreur</h1>
      <p className="mt-4 text-neutral-600">{message}</p>
    </section>
  );
}
