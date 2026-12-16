"use client";

import { useState } from "react";
import { AccessDenied } from "@/components/common";
import { EventFeed } from "@/components/supervision";
import { Button, Panel } from "@/components/ui";
import { useEventStream } from "@/hooks";
import type { EventSeverity } from "@/models";

// Filtres de gravité proposés : « Tous » ou une gravité précise, avec son libellé en toutes lettres.
// Pourquoi un type union : le filtre ne peut porter qu'une valeur connue, « all » compris.
type SeverityFilter = "all" | EventSeverity;

// Filtres affichés, dans l'ordre : du plus large au plus grave.
const FILTERS: { id: SeverityFilter; label: string }[] = [
  { id: "all", label: "Tous" },
  { id: "critical", label: "Critique" },
  { id: "warning", label: "Attention" },
  { id: "info", label: "Information" },
];

// Page Événements côté client : fil en direct avec l'état de la connexion, filtrable par gravité.
// Pourquoi le filtre ici : c'est un choix d'affichage ; le flux et son état restent dans le hook.
export function EventsView() {
  const stream = useEventStream();
  const [severity, setSeverity] = useState<SeverityFilter>("all");

  if (stream.forbidden) {
    return <AccessDenied />;
  }

  // Pourquoi filtrer ici et non dans le hook : le flux garde tous les événements, seul l'affichage change.
  const visible =
    severity === "all"
      ? stream.events
      : stream.events.filter((event) => event.severity === severity);

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Événements</h1>
        <p className="text-muted mt-1 text-sm">
          Fil en direct des événements de la plateforme, du plus récent au plus
          ancien.
        </p>
      </div>
      <Panel
        title="Fil des événements"
        actions={
          <div
            role="group"
            aria-label="Filtrer par gravité"
            className="flex flex-wrap gap-2"
          >
            {FILTERS.map((filter) => (
              <Button
                key={filter.id}
                variant={severity === filter.id ? "primary" : "secondary"}
                size="sm"
                aria-pressed={severity === filter.id}
                onClick={() => setSeverity(filter.id)}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        }
      >
        <EventFeed events={visible} status={stream.status} now={new Date()} />
      </Panel>
    </section>
  );
}
