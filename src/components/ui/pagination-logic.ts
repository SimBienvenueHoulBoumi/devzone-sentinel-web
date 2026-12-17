// Logique de pagination pure : aucun React, aucun rendu, donc testable sans DOM.
// Pages numérotées à partir de 1, comme l'affichage ; les bornes sont toujours respectées.

// Élément de la barre de numéros : une page, ou une coupure « … » (non cliquable).
export type PageItem = number | "…";

// Au-delà de cette quantité de pages, la barre affiche une fenêtre et des coupures.
const WINDOW_MAX = 7;

// Nombre de pages pour un total de lignes. Pourquoi au moins 1 : un tableau vide garde une page 1 valide.
export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}

// Ramène une page demandée dans les bornes [1, nombre de pages].
// Pourquoi : quand les données diminuent, la page courante peut sortir de la plage et afficher un tableau vide.
export function clampPage(page: number, total: number, size: number): number {
  return Math.min(Math.max(1, page), pageCount(total, size));
}

// Tranche des lignes correspondant à une page. Ne modifie jamais le tableau reçu.
export function paginate<T>(rows: T[], page: number, size: number): T[] {
  const safeSize = Math.max(1, Math.floor(size));
  const current = clampPage(page, rows.length, safeSize);
  const start = (current - 1) * safeSize;
  return rows.slice(start, start + safeSize);
}

// Numéros de lignes affichés dans le texte « 11–20 sur 47 » : premier et dernier index, 1-based.
// Pourquoi 0 à 0 pour un total nul : le texte ne doit pas annoncer une ligne qui n'existe pas.
export function pageBounds(
  page: number,
  size: number,
  total: number,
): { start: number; end: number } {
  if (total <= 0) {
    return { start: 0, end: 0 };
  }
  const safeSize = Math.max(1, Math.floor(size));
  const current = clampPage(page, total, safeSize);
  return {
    start: (current - 1) * safeSize + 1,
    end: Math.min(current * safeSize, total),
  };
}

// Éléments de la barre de numéros pour une page courante donnée.
// Jusqu'à 7 pages : toutes. Au-delà : première, dernière, fenêtre autour de la courante, et « … » aux coupures.
export function pageWindow(current: number, total: number): PageItem[] {
  const last = Math.max(1, total);
  if (last <= WINDOW_MAX) {
    return range(1, last);
  }
  const page = Math.min(Math.max(1, current), last);
  if (page <= 4) {
    return [1, 2, 3, 4, 5, "…", last];
  }
  if (page >= last - 3) {
    return [1, "…", last - 4, last - 3, last - 2, last - 1, last];
  }
  return [1, "…", page - 1, page, page + 1, "…", last];
}

// Suite d'entiers de from à to inclus.
function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}
