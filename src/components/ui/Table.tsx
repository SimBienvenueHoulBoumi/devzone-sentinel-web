"use client";

import { ArrowDownUp, ArrowDown, ArrowUp } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/provider";
import { EmptyState } from "./EmptyState";
import { Pagination } from "./Pagination";
import { Skeleton } from "./Skeleton";
import { clampPage, paginate } from "./pagination-logic";

// Taille de page par défaut : au-delà de 10 lignes, le tableau est découpé en pages.
const DEFAULT_PAGE_SIZE = 10;

// Classes des cellules selon l'alignement de la colonne (constantes hors className, voir plus bas).
const tdClass = "px-4 py-3 align-middle";
const tdRightClass = "px-4 py-3 align-middle text-right";

// Colonne du tableau : libellé, rendu de la cellule, et valeur de tri si la colonne est triable.
// Pourquoi « align » sur la colonne : l'en-tête et les cellules doivent s'aligner ensemble, donc le sens est décidé ici, une seule fois.
export interface TableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  align?: "left" | "right";
}

// Props du tableau : colonnes, lignes, légende accessible et états (chargement, vide, filtre).
export interface TableProps<T> {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  // Texte sur lequel porte le filtre ; sans lui, le tableau n'a pas de champ de filtre.
  filterText?: (row: T) => string;
  // Lignes par page ; sans barre tant que les lignes affichées ne dépassent pas cette taille.
  pageSize?: number;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

// Sens de tri courant : ascendant, descendant, ou aucun tri (ordre d'origine).
type SortState = { key: string; direction: "asc" | "desc" } | null;

// Normalise un texte pour le filtre : minuscules et sans accents, pour que « elea » trouve « Éléa ».
function normalizeText(value: string, tag: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase(tag)
    .trim();
}

// Tableau dense avec tri par colonne, filtre texte, pagination, squelette de chargement et état vide.
// Pourquoi 'use client' : le tri, le filtre et la page sont des états du navigateur ; les colonnes portent des fonctions,
// donc ce tableau est utilisé depuis un composant client, jamais directement passé depuis le serveur.
export function Table<T>({
  caption,
  columns,
  rows,
  getRowKey,
  filterText,
  pageSize = DEFAULT_PAGE_SIZE,
  loading = false,
  emptyTitle,
  emptyDescription,
}: TableProps<T>) {
  const { t, tag } = useI18n();
  const filterId = useId();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(1);

  // Pourquoi useMemo : le filtrage et le tri ne doivent pas recommencer à chaque frappe hors du champ de filtre.
  const visibleRows = useMemo(() => {
    const needle = normalizeText(query, tag);
    const filtered =
      filterText && needle
        ? rows.filter((row) =>
            normalizeText(filterText(row), tag).includes(needle),
          )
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
      return String(left).localeCompare(String(right), tag) * factor;
    });
  }, [rows, query, filterText, sort, columns, tag]);

  // Pourquoi la pagination après le tri : la page porte sur l'ordre affiché, et un nouveau tri repart de la page 1.
  const currentPage = clampPage(page, visibleRows.length, pageSize);
  // Pourquoi ramener l'état : si les lignes diminuent, la page stockée ne doit pas rester hors bornes ni revenir plus tard.
  if (currentPage !== page) {
    setPage(currentPage);
  }
  const pageRows = useMemo(
    () => paginate(visibleRows, currentPage, pageSize),
    [visibleRows, currentPage, pageSize],
  );
  const showPagination = visibleRows.length > pageSize;

  // Pourquoi cycler asc, desc, puis aucun : un troisième clic restitue l'ordre d'origine, comme dans les consoles usuelles.
  function toggleSort(key: string) {
    setPage(1);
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
            {t("table.filterLabel")}
          </label>
          <input
            id={filterId}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={t("table.filter")}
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
                // Pourquoi des constantes hors de className : le plugin Tailwind de Prettier réécrit les chaînes de className et retirerait l'espace de « justify-end ».
                const right = column.align === "right";
                // Pourquoi align-middle (cellule et contenu) : sans lui, la flèche d'un en-tête triable sert de ligne de
                // base et remonte son libellé au-dessus des en-têtes simples.
                const thClass = right
                  ? "px-4 py-2 align-middle font-medium text-right"
                  : "px-4 py-2 align-middle font-medium";
                const buttonBase =
                  "hover:text-graphite focus-visible:outline-signal inline-flex items-center gap-1 rounded-sm align-middle focus-visible:outline-2";
                const buttonClass = right
                  ? `${buttonBase} justify-end`
                  : buttonBase;
                const sortIcon =
                  active === "asc" ? (
                    <ArrowUp aria-hidden="true" size={16} />
                  ) : active === "desc" ? (
                    <ArrowDown aria-hidden="true" size={16} />
                  ) : (
                    <ArrowDownUp aria-hidden="true" size={16} />
                  );
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={column.sortValue ? ariaSort : undefined}
                    className={thClass}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className={buttonClass}
                      >
                        {/* Pourquoi la flèche avant le libellé à droite : le libellé reste collé au bord droit, comme les valeurs. */}
                        {right ? (
                          <>
                            {sortIcon}
                            {column.header}
                          </>
                        ) : (
                          <>
                            {column.header}
                            {sortIcon}
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex items-center align-middle">
                        {column.header}
                      </span>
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
                    title={
                      rows.length === 0
                        ? (emptyTitle ?? t("table.noData"))
                        : t("table.noResult")
                    }
                    description={
                      rows.length === 0 ? emptyDescription : t("table.noMatch")
                    }
                  />
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr key={getRowKey(row)} className="hover:bg-mist/60">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={
                        column.align === "right" ? tdRightClass : tdClass
                      }
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {showPagination ? (
        <Pagination
          page={currentPage}
          pageSize={pageSize}
          total={visibleRows.length}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
