"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/provider";

// Un niveau du fil d'Ariane : son libellé et son lien (absent pour le niveau courant).
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

// Props du fil d'Ariane.
export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

// Fil d'Ariane : indique où se trouve l'utilisateur ; le dernier niveau est la page courante.
// Pourquoi aria-current="page" sur le dernier : c'est la convention ARIA pour un fil d'Ariane.
export function Breadcrumbs({ items }: BreadcrumbsProps) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("common.breadcrumbs")}>
      <ol className="text-muted flex flex-wrap items-center gap-1 text-sm">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li
              key={`${item.label}-${index}`}
              className="flex items-center gap-1"
            >
              {index > 0 ? <ChevronRight aria-hidden="true" size={16} /> : null}
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="hover:text-graphite focus-visible:outline-signal rounded-sm underline-offset-4 hover:underline focus-visible:outline-2"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={isLast ? "text-graphite font-medium" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
