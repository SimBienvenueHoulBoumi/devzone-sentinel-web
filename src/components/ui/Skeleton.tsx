// Props du squelette : sa forme se règle par classes (largeur, hauteur).
export interface SkeletonProps {
  className?: string;
}

// Bloc de chargement en attente de contenu ; décoratif, l'état de chargement est annoncé ailleurs.
// Pourquoi aria-hidden : un lecteur d'écran ne doit pas énumérer des blocs vides.
// Pourquoi l'animation seulement si le mouvement est permis : prefers-reduced-motion reste respecté.
export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`bg-line rounded motion-safe:animate-pulse ${className}`}
    />
  );
}
