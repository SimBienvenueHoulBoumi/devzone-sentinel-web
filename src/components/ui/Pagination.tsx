import { Button } from "./Button";
import { pageBounds, pageCount, pageWindow } from "./pagination-logic";

// Props de la barre de pagination : page courante (1-based), taille de page, total de lignes et changement de page.
export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

// Barre de pagination du tableau : Précédent, numéros (avec … au-delà de 7 pages), Suivant, et le texte « 11–20 sur 47 ».
// Pourquoi une barre sans logique métier : elle ne fait que présenter la page demandée, le parent garde l'état.
export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: PaginationProps) {
  const lastPage = pageCount(total, pageSize);
  const current = Math.min(Math.max(1, page), lastPage);
  const { start, end } = pageBounds(current, pageSize, total);

  return (
    <nav
      aria-label="Pagination du tableau"
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p className="text-muted">{`${start}–${end} sur ${total}`}</p>
      <div className="flex flex-wrap items-center gap-1">
        <Button
          variant="secondary"
          size="sm"
          disabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
        >
          Précédent
        </Button>
        {pageWindow(current, lastPage).map((item, index) =>
          item === "…" ? (
            <span
              key={`gap-${index}`}
              className="text-muted px-2"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <Button
              key={item}
              variant={item === current ? "primary" : "ghost"}
              size="sm"
              aria-current={item === current ? "page" : undefined}
              aria-label={`Page ${item}`}
              onClick={() => onPageChange(item)}
            >
              {item}
            </Button>
          ),
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={current >= lastPage}
          onClick={() => onPageChange(current + 1)}
        >
          Suivant
        </Button>
      </div>
    </nav>
  );
}
