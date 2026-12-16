import Link from "next/link";
import { EmptyState, StatusBadge, type StatusLevel } from "@/components/ui";
import type { PlatformEventRecord, StreamStatus } from "@/models";
import { appSubjectPath } from "./app-links";
import { KIND_LABELS, SEVERITY_LEVEL } from "./event-format";
import { formatExactDate, formatRelativeTime } from "./format";

// Props du fil : événements déjà filtrés et état de la connexion au flux.
export interface EventFeedProps {
  events: PlatformEventRecord[];
  status: StreamStatus;
  // Instant de référence pour la date relative ; fourni par l'appelant pour rester pur à l'affichage.
  now: Date;
}

// Libellé et niveau affichés pour chaque état du flux ; le mot seul porte le sens, la pastille ajoute l'icône.
// Pourquoi un tableau de correspondances : l'état de connexion se lit sans deviner à partir de la couleur.
const STATUS_DISPLAY: Record<
  StreamStatus,
  { level: StatusLevel; label: string }
> = {
  connected: { level: "ok", label: "Flux en direct" },
  connecting: { level: "unknown", label: "Connexion en cours" },
  disconnected: { level: "critical", label: "Flux coupé, reconnexion" },
};

// Sujet d'un événement : un lien vers la page de l'application quand il en désigne une, un texte sinon.
// Pourquoi un lien seulement pour une application : un nœud ou une sonde n'a pas de page de détail.
function SubjectLabel({ subject }: { subject: string }) {
  const path = appSubjectPath(subject);
  if (path === null) {
    return <>{subject}</>;
  }
  return (
    <Link
      href={path}
      className="hover:text-graphite focus-visible:outline-signal rounded-sm underline underline-offset-4 focus-visible:outline-2"
    >
      {subject}
    </Link>
  );
}

// Fil d'événements : état de la connexion, puis chaque événement avec sa gravité (icône et mot), sa date et son message.
// Pourquoi role="log" : c'est le motif ARIA d'un journal qui se remplit, les nouveaux éléments sont annoncés sans reprendre tout le fil.
export function EventFeed({ events, status, now }: EventFeedProps) {
  const display = STATUS_DISPLAY[status];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Connexion :</span>
        <StatusBadge level={display.level} label={display.label} />
      </div>
      {events.length === 0 ? (
        <EmptyState
          title="Aucun événement"
          description="Les événements apparaissent ici dès que la plateforme en signale un."
        />
      ) : (
        <ol
          role="log"
          aria-label="Fil des événements"
          aria-live="polite"
          className="divide-line flex flex-col divide-y"
        >
          {events.map((event) => (
            <li key={event.id} className="flex flex-col gap-1 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge level={SEVERITY_LEVEL[event.severity]} />
                <span className="font-medium">{KIND_LABELS[event.kind]}</span>
                <span className="text-muted">
                  <SubjectLabel subject={event.subject} />
                </span>
                <time
                  dateTime={event.time.toISOString()}
                  title={formatExactDate(event.time)}
                  className="text-muted ml-auto tabular-nums"
                >
                  {formatRelativeTime(event.time, now)}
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
