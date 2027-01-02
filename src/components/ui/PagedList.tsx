"use client";

import { useState, type ReactNode } from "react";
import { Pagination } from "./Pagination";
import { clampPage, paginate } from "./pagination-logic";

// Props de la liste : ses éléments, et de quoi les nommer et les dessiner.
export interface PagedListProps<T> {
  // Nom de la liste, lu avec sa barre : une page peut en avoir plusieurs.
  label: string;
  items: T[];
  pageSize: number;
  keyOf: (item: T) => string;
  render: (item: T) => ReactNode;
  className?: string;
  // Clé d'un élément à montrer dès qu'il apparaît, même sur une autre page ; l'utilisateur reste libre ensuite.
  reveal?: string;
}

// Liste montrée page par page, avec la même barre que les tableaux ; courte, elle n'en a pas.
// Pour repartir de la première page (nouvelle recherche), l'appelant change sa « key ».
export function PagedList<T>({
  label,
  items,
  pageSize,
  keyOf,
  render,
  className,
  reveal = "",
}: PagedListProps<T>) {
  const index = reveal ? items.findIndex((item) => keyOf(item) === reveal) : -1;
  const present = index >= 0 ? reveal : "";
  const [requested, setPage] = useState(1);
  const [seen, setSeen] = useState(present);
  let page = clampPage(requested, items.length, pageSize);
  if (present !== seen) {
    setSeen(present);
    if (present) {
      page = Math.floor(index / pageSize) + 1;
    }
  }
  // L'état suit la page montrée : sinon une page disparue reviendrait d'elle-même plus tard.
  if (page !== requested) {
    setPage(page);
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className={className}>
        {paginate(items, page, pageSize).map((item) => (
          <li key={keyOf(item)}>{render(item)}</li>
        ))}
      </ul>
      {items.length > pageSize ? (
        <Pagination
          label={label}
          page={page}
          pageSize={pageSize}
          total={items.length}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
