"use client";

import Link from "next/link";
import { LINK_CLASS, StatusBadge } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { AttentionItem } from "./attention";
import { formatExactDate, formatRelativeTime } from "./format";

// Ce qui demande une action, du plus grave au moins grave.
export function AttentionList({ items }: { items: AttentionItem[] }) {
  return (
    <ul className="bg-paper divide-line divide-y">
      {items.map((item) => (
        <li key={item.subject}>
          <AttentionRow item={item} />
        </li>
      ))}
    </ul>
  );
}

// Rien à traiter.
export function NothingToHandle() {
  const { t } = useI18n();
  return (
    <p className="bg-paper flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 text-sm">
      <StatusBadge level="ok" label={t("home.nothing")} />
      <span className="text-muted">{t("home.nothingText")}</span>
    </p>
  );
}

// Ligne d'un problème : gravité, sujet et cause, ancienneté ; mêmes colonnes que les chiffres du dessus.
function AttentionRow({ item }: { item: AttentionItem }) {
  const { locale } = useI18n();
  return (
    <div className="grid items-center gap-x-4 gap-y-1 py-3.5 text-sm lg:grid-cols-4">
      <div className="px-5">
        <StatusBadge level={item.severity} />
      </div>
      <div className="min-w-0 px-5 lg:col-span-2">
        <p className="font-semibold break-words">
          {item.path ? (
            <Link href={item.path} className={LINK_CLASS}>
              {item.subject}
            </Link>
          ) : (
            item.subject
          )}
        </p>
        <p className="text-muted break-words">{item.detail}</p>
      </div>
      <time
        dateTime={item.since.toISOString()}
        title={formatExactDate(item.since, locale)}
        className="text-muted px-5"
      >
        {formatRelativeTime(item.since, new Date(), locale)}
      </time>
    </div>
  );
}
