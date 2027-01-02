"use client";

import { useI18n } from "@/i18n/provider";
import type { ButtonHTMLAttributes } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageBounds, pageCount, pageWindow } from "./pagination-logic";

// Props de la barre de pagination : page courante (1-based), taille de page, total de lignes et changement de page.
export interface PaginationProps {
  // Nom de la liste, quand la page a plusieurs barres.
  label?: string;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

// Barre de pagination du tableau : Précédent, numéros (avec … au-delà de 7 pages), Suivant, et le texte « 11–20 sur 47 ».
// Pourquoi une barre sans logique métier : elle ne fait que présenter la page demandée, le parent garde l'état.
export function Pagination({
  label,
  page,
  pageSize,
  total,
  onPageChange,
}: PaginationProps) {
  const { t } = useI18n();
  const lastPage = pageCount(total, pageSize);
  const current = Math.min(Math.max(1, page), lastPage);
  const { start, end } = pageBounds(current, pageSize, total);

  return (
    <nav
      aria-label={
        label ? t("table.paginationOf", { list: label }) : t("table.pagination")
      }
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p className="text-muted">{t("table.range", { start, end, total })}</p>
      <div className="flex items-stretch gap-1">
        <PageButton
          disabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
        >
          <ChevronLeft aria-hidden="true" size={16} />
          <span className="sr-only sm:not-sr-only">{t("table.previous")}</span>
        </PageButton>
        {pageWindow(current, lastPage).map((item, index) =>
          item === "…" ? (
            <span
              key={`gap-${index}`}
              className="text-muted flex h-8 items-center px-2"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <PageButton
              key={item}
              aria-current={item === current ? "page" : undefined}
              aria-label={t("table.page", { page: item })}
              onClick={() => onPageChange(item)}
            >
              {item}
            </PageButton>
          ),
        )}
        <PageButton
          disabled={current >= lastPage}
          onClick={() => onPageChange(current + 1)}
        >
          <span className="sr-only sm:not-sr-only">{t("table.next")}</span>
          <ChevronRight aria-hidden="true" size={16} />
        </PageButton>
      </div>
    </nav>
  );
}

// Bouton de la barre : la page courante sur le pétrole de la marque.
function PageButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="bg-paper enabled:hover:bg-shell-active aria-[current=page]:bg-lagoon aria-[current=page]:enabled:hover:bg-lagoon aria-[current=page]:text-paper focus-visible:outline-signal flex h-8 min-w-8 items-center justify-center gap-1 px-2 tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:opacity-50 aria-[current=page]:font-semibold"
    />
  );
}
