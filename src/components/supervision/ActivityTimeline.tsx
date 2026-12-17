import Link from "next/link";
import { EmptyState, StatusBadge } from "@/components/ui";
import { appDetailPath } from "./app-links";
import type { ActivityEntry } from "./activity";
import { EventSubject } from "./EventSubject";
import { KIND_LABELS, SEVERITY_LEVEL } from "./event-format";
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
  emptyTitle = "Aucune activité",
  emptyDescription = "Les événements et les réparations apparaissent ici dès que la plateforme en signale.",
}: ActivityTimelineProps) {
  if (entries.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <ol
      role="log"
      aria-label="Chronologie de l'activité"
      aria-live="polite"
      className="divide-line flex flex-col divide-y"
    >
      {entries.map((entry) => (
        <li key={entry.key} className="flex flex-col gap-1 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            {entry.type === "event" ? (
              <>
                <StatusBadge level={SEVERITY_LEVEL[entry.severity]} />
                <span className="font-medium">
                  {KIND_LABELS[entry.event.kind]}
                </span>
                <span className="text-muted">
                  <EventSubject subject={entry.event.subject} />
                </span>
              </>
            ) : (
              <>
                <StatusBadge level="info" />
                <span className="font-medium">Réparation</span>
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
              title={formatExactDate(entry.time)}
              className="text-muted ml-auto tabular-nums"
            >
              {formatRelativeTime(entry.time, now)}
            </time>
          </div>
          {entry.type === "event" ? (
            <p>{entry.event.message}</p>
          ) : (
            <p>
              {entry.repair.action}
              {entry.repair.dryRun ? " (essai)" : ""} : {entry.repair.result}
              {" — "}
              {entry.repair.reason || "Aucune raison renseignée"}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
