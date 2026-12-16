import type { Link } from "@/models";

// Props de la carte : un lien de service, affichage seulement.
export interface LinkCardProps {
  link: Link;
}

// Carte d'un service : le lien ouvre l'URL dans un nouvel onglet ; le nom accessible l'annonce.
// Pourquoi le texte masqué : un lecteur d'écran doit savoir que le lien ouvre un autre onglet.
export function LinkCard({ link }: LinkCardProps) {
  return (
    <article className="rounded-lg border border-neutral-200 p-4">
      <h3 className="font-semibold">
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-700 underline-offset-4 hover:underline"
        >
          {link.name}
          {/* L'espace doit être un nœud texte explicite : un espace dans le span masqué est perdu dans le nom accessible. */}{" "}
          <span className="sr-only">(s&apos;ouvre dans un nouvel onglet)</span>
        </a>
      </h3>
      {link.description ? (
        <p className="mt-1 text-sm text-neutral-600">{link.description}</p>
      ) : null}
    </article>
  );
}
