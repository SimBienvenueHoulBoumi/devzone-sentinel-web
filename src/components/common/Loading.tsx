// Props de l'indicateur de chargement : libellé lu par les lecteurs d'écran.
export interface LoadingProps {
  label?: string;
}

// Indicateur de chargement annoncé comme état (role="status") sans animation qui gêne la lecture.
export function Loading({ label = "Chargement…" }: LoadingProps) {
  return (
    <p role="status" className="p-8 text-neutral-600">
      {label}
    </p>
  );
}
