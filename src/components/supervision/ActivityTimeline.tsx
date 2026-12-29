"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { EmptyState, StatusBadge } from "@/components/ui";
import { appDetailPath } from "./app-links";
import type { ActivityEntry } from "./activity";
import { EventSubject } from "./EventSubject";
import { kindLabel, severityLevel } from "./event-format";
import { formatExactDate, formatRelativeTime } from "./format";

// Props de la chronologie : entrées déjà fusionnées et filtrées, et instant de référence des dates relatives.
export interface ActivityTimelineProps {
  entries: ActivityEntry[];
  now: Date;
  emptyTitle?: string;
  emptyDescription?: string;
}

// Chronologie unique de l'Activité : événements et réparations mêlés, du plus récent au plus ancien.
// Pourquoi une liste plutôt qu'un tableau : les deux sources n'ont pas les mêmes colonnes, la lecture chronologique prime.
export function ActivityTimeline({
  entries,
  now,
  emptyTitle,
  emptyDescription,
}: ActivityTimelineProps) {
  const { t, locale } = useI18n();
  if (entries.length === 0) {
    return (
      <EmptyState
        title={emptyTitle ?? t("activity.none")}
        description={emptyDescription ?? t("activity.noneText")}
      />
    );
  }

  return (
    <ol
      role="log"
      aria-label={t("activity.timeline")}
      aria-live="polite"
      className="bg-paper divide-line flex flex-col divide-y px-5 py-2"
    >
      {entries.map((entry) => (
        <li key={entry.key} className="flex flex-col gap-1 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            {entry.type === "event" ? (
              <>
                {entry.resolved ? (
                  <StatusBadge level="ok" label={t("activity.resolved")} />
                ) : (
                  <StatusBadge level={severityLevel(entry.severity)} />
                )}
                <span className="font-medium">
                  {t(kindLabel(entry.event.kind))}
                </span>
                <span className="text-muted">
                  <EventSubject subject={entry.event.subject} />
                </span>
              </>
            ) : (
              <>
                <StatusBadge level="info" />
                <span className="font-medium">{t("activity.repair")}</span>
                <span className="text-muted">
                  <Link
                    href={appDetailPath(
                      entry.repair.namespace,
                      entry.repair.name,
                    )}
                    className="hover:text-graphite focus-visible:outline-signal rounded-sm underline underline-offset-4 focus-visible:outline-2"
                  >
                    {entry.repair.namespace}/{entry.repair.name}
                  </Link>
                </span>
              </>
            )}
            <time
              dateTime={entry.time.toISOString()}
              title={formatExactDate(entry.time, locale)}
              className="text-muted ml-auto tabular-nums"
            >
              {formatRelativeTime(entry.time, now, locale)}
            </time>
          </div>
          {entry.type === "event" ? (
            <p>{entry.event.message}</p>
          ) : (
            <p>
              {t("activity.repairLine", {
                action: entry.repair.action,
                dryRun: entry.repair.dryRun ? t("activity.dryRun") : "",
                result: entry.repair.result,
                reason: entry.repair.reason || t("activity.noReason"),
              })}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
