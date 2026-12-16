"use client";

import { ArrowDownUp, ArrowDown, ArrowUp } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { EmptyState } from "./EmptyState";
import { Skeleton } from "./Skeleton";

// Colonne du tableau : libellé, rendu de la cellule, et valeur de tri si la colonne est triable.
export interface TableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
}

// Props du tableau : colonnes, lignes, légende accessible et états (chargement, vide, filtre).
export interface TableProps<T> {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  // Texte sur lequel porte le filtre ; sans lui, le tableau n'a pas de champ de filtre.
  filterText?: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

// Sens de tri courant : ascendant, descendant, ou aucun tri (ordre d'origine).
type SortState = { key: string; direction: "asc" | "desc" } | null;

// Normalise un texte pour le filtre : minuscules et sans accents, pour que « elea » trouve « Éléa ».
function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("fr")
    .trim();
}

// Tableau dense avec tri par colonne, filtre texte, squelette de chargement et état vide.
// Pourquoi 'use client' : le tri et le filtre sont des états du navigateur ; les colonnes portent des fonctions,
// donc ce tableau est utilisé depuis un composant client, jamais directement passé depuis le serveur.
export function Table<T>({
  caption,
  columns,
  rows,
  getRowKey,
  filterText,
  loading = false,
  emptyTitle = "Aucune donnée",
  emptyDescription,
}: TableProps<T>) {
  const filterId = useId();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>(null);

  // Pourquoi useMemo : le filtrage et le tri ne doivent pas recommencer à chaque frappe hors du champ de filtre.
  const visibleRows = useMemo(() => {
    const needle = normalizeText(query);
    const filtered =
      filterText && needle
        ? rows.filter((row) => normalizeText(filterText(row)).includes(needle))
        : rows;
    const column = sort ? columns.find((c) => c.key === sort.key) : undefined;
    if (!sort || !column?.sortValue) {
      return filtered;
    }
    const sortValue = column.sortValue;
    const factor = sort.direction === "asc" ? 1 : -1;
    // Pourquoi copier : rows vient des props, on ne le trie jamais sur place.
    return [...filtered].sort((a, b) => {
      const left = sortValue(a);
      const right = sortValue(b);
      if (typeof left === "number" && typeof right === "number") {
        return (left - right) * factor;
      }
      return String(left).localeCompare(String(right), "fr") * factor;
    });
  }, [rows, query, filterText, sort, columns]);

  // Pourquoi cycler asc, desc, puis aucun : un troisième clic restitue l'ordre d'origine, comme dans les consoles usuelles.
  function toggleSort(key: string) {
    setSort((current) => {
      if (!current || current.key !== key) {
        return { key, direction: "asc" };
      }
      if (current.direction === "asc") {
        return { key, direction: "desc" };
      }
      return null;
    });
  }

  const showFilter = Boolean(filterText);
  const columnCount = columns.length;

  return (
    <div className="flex flex-col gap-3">
      {showFilter ? (
        <div>
          <label htmlFor={filterId} className="sr-only">
            Filtrer le tableau
          </label>
          <input
            id={filterId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filtrer"
            className="border-line bg-paper focus-visible:outline-signal h-9 w-full max-w-xs rounded-md border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          />
        </div>
      ) : null}
      <div className="border-line bg-paper overflow-x-auto rounded-lg border">
        <table
          className="w-full border-collapse text-left text-sm"
          aria-busy={loading || undefined}
        >
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-mist text-muted">
            <tr>
              {columns.map((column) => {
                const active = sort?.key === column.key ? sort.direction : null;
                const ariaSort = active
                  ? active === "asc"
                    ? "ascending"
                    : "descending"
                  : "none";
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={column.sortValue ? ariaSort : undefined}
                    className="px-4 py-2 font-medium"
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className="hover:text-graphite focus-visible:outline-signal inline-flex items-center gap-1 rounded-sm focus-visible:outline-2"
                      >
                        {column.header}
                        {active === "asc" ? (
                          <ArrowUp aria-hidden="true" size={16} />
                        ) : active === "desc" ? (
                          <ArrowDown aria-hidden="true" size={16} />
                        ) : (
                          <ArrowDownUp aria-hidden="true" size={16} />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {loading ? (
              Array.from({ length: 3 }, (_, index) => (
                <tr key={`skeleton-${index}`}>
                  <td colSpan={columnCount} className="px-4 py-3">
                    <Skeleton className="h-4 w-full" />
                  </td>
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columnCount}>
                  <EmptyState
                    title={rows.length === 0 ? emptyTitle : "Aucun résultat"}
                    description={
                      rows.length === 0
                        ? emptyDescription
                        : "Aucune ligne ne correspond au filtre."
                    }
                  />
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr key={getRowKey(row)} className="hover:bg-mist/60">
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-3 align-middle">
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
