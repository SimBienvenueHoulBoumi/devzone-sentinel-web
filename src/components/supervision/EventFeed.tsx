"use client";

import { EmptyState, StatusBadge, type StatusLevel } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { PlatformEventRecord, StreamStatus } from "@/models";
import { EventSubject } from "./EventSubject";
import { KIND_LABELS, SEVERITY_LEVEL } from "./event-format";
import { formatExactDate, formatRelativeTime } from "./format";

// Props du fil : événements déjà filtrés et état de la connexion au flux.
export interface EventFeedProps {
  events: PlatformEventRecord[];
  status: StreamStatus;
  // Instant de référence pour la date relative ; fourni par l'appelant pour rester pur à l'affichage.
  now: Date;
  // Textes de l'état vide, personnalisables selon la page (alertes, événements d'une application…).
  emptyTitle?: string;
  emptyDescription?: string;
}

// Libellé et niveau affichés pour chaque état du flux ; le mot seul porte le sens, la pastille ajoute l'icône.
// Pourquoi un tableau de correspondances : l'état de connexion se lit sans deviner à partir de la couleur.
const STATUS_DISPLAY: Record<
  StreamStatus,
  { level: StatusLevel; labelKey: MessageKey }
> = {
  connected: { level: "ok", labelKey: "events.live" },
  connecting: { level: "unknown", labelKey: "events.connecting" },
  disconnected: { level: "critical", labelKey: "events.disconnected" },
};

// Fil d'événements : état de la connexion, puis chaque événement avec sa gravité (icône et mot), sa date et son message.
// Pourquoi role="log" : c'est le motif ARIA d'un journal qui se remplit, les nouveaux éléments sont annoncés sans reprendre tout le fil.
export function EventFeed({
  events,
  status,
  now,
  emptyTitle,
  emptyDescription,
}: EventFeedProps) {
  const { t, locale } = useI18n();
  const display = STATUS_DISPLAY[status];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">{t("events.connection")}</span>
        <StatusBadge level={display.level} label={t(display.labelKey)} />
      </div>
      {events.length === 0 ? (
        <EmptyState
          title={emptyTitle ?? t("events.none")}
          description={emptyDescription ?? t("events.noneText")}
        />
      ) : (
        <ol
          role="log"
          aria-label={t("events.feed")}
          aria-live="polite"
          className="divide-line flex flex-col divide-y"
        >
          {events.map((event) => (
            <li key={event.id} className="flex flex-col gap-1 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge level={SEVERITY_LEVEL[event.severity]} />
                <span className="font-medium">
                  {t(KIND_LABELS[event.kind])}
                </span>
                <span className="text-muted">
                  <EventSubject subject={event.subject} />
                </span>
                <time
                  dateTime={event.time.toISOString()}
                  title={formatExactDate(event.time, locale)}
                  className="text-muted ml-auto tabular-nums"
                >
                  {formatRelativeTime(event.time, now, locale)}
                </time>
              </div>
              <p>{event.message}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
