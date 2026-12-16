import Link from "next/link";

// Props de la navigation : la supervision n'apparaît que si l'API a confirmé le droit.
export interface NavigationProps {
  canSupervise: boolean;
}

// Navigation principale ; le lien « Supervision » est masqué sans droit (l'API reste la seule barrière).
export function Navigation({ canSupervise }: NavigationProps) {
  return (
    <nav aria-label="Navigation principale">
      <ul className="flex gap-6">
        <li>
          <Link
            href="/"
            className="text-neutral-700 underline-offset-4 hover:underline"
          >
            Portail
          </Link>
        </li>
        {canSupervise ? (
          <li>
            <Link
              href="/supervision"
              className="text-neutral-700 underline-offset-4 hover:underline"
            >
              Supervision
            </Link>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
