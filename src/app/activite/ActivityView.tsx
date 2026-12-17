"use client";

import { useState } from "react";
import { AccessDenied, Loading } from "@/components/common";
import {
  ActivityTimeline,
  StaleAlert,
  SupervisionHeader,
  filterActivity,
  mergeActivity,
  type ActivitySeverityFilter,
  type ActivityTypeFilter,
} from "@/components/supervision";
import { Alert, Tabs } from "@/components/ui";
import { useEventStream, useSupervision } from "@/hooks";
import { getHistory } from "@/services/history.service";

// Filtres de type proposés, dans l'ordre d'affichage.
const TYPE_FILTERS: { id: ActivityTypeFilter; label: string }[] = [
  { id: "all", label: "Tout" },
  { id: "event", label: "Événements" },
  { id: "repair", label: "Réparations" },
];

// Filtres de gravité proposés, du plus large au plus grave.
const SEVERITY_FILTERS: { id: ActivitySeverityFilter; label: string }[] = [
  { id: "all", label: "Toutes" },
  { id: "critical", label: "Critique" },
  { id: "warning", label: "Attention" },
  { id: "info", label: "Information" },
];

// Chargement de l'historique : défini hors du composant, il reste stable d'un rendu à l'autre.
function loadHistory() {
  return getHistory();
}

// Conteneur client de l'Activité : fusionne le flux d'événements et l'historique des réparations.
// Pourquoi ici les filtres : ce sont des choix d'affichage ; les données restent dans les hooks.
export function ActivityView() {
  const stream = useEventStream();
  const history = useSupervision(loadHistory);
  const [type, setType] = useState<ActivityTypeFilter>("all");
  const [severity, setSeverity] = useState<ActivitySeverityFilter>("all");

  if (stream.forbidden || history.forbidden) {
    return <AccessDenied />;
  }

  const entries = mergeActivity(stream.events, history.data ?? []);
  const visible = filterActivity(entries, { type, severity });
  const filtered = type !== "all" || severity !== "all";
  const now = new Date();

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title="Activité"
        updatedAt={history.updatedAt}
        onRefresh={history.refresh}
      />
      <p className="text-muted text-sm">
        Événements et réparations, du plus récent au plus ancien.
      </p>
      {history.error && history.updatedAt ? (
        <StaleAlert updatedAt={history.updatedAt} />
      ) : null}
      {history.error && !history.data ? (
        <Alert level="critical" title="Réparations indisponibles">
          L&apos;historique ne peut pas être lu pour le moment. Réessayez plus
          tard.
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          label="Filtrer par type"
          items={TYPE_FILTERS}
          activeId={type}
          onChange={(id) => {
            const next = TYPE_FILTERS.find((item) => item.id === id);
            if (next) {
              setType(next.id);
            }
          }}
        />
        <Tabs
          label="Filtrer par gravité"
          items={SEVERITY_FILTERS}
          activeId={severity}
          onChange={(id) => {
            const next = SEVERITY_FILTERS.find((item) => item.id === id);
            if (next) {
              setSeverity(next.id);
            }
          }}
        />
      </div>

      {!history.data && !history.error && entries.length === 0 ? (
        <Loading label="Chargement de l'activité" />
      ) : (
        <ActivityTimeline
          entries={visible}
          now={now}
          emptyTitle={
            filtered ? "Aucune activité pour ces filtres" : "Aucune activité"
          }
          emptyDescription={
            filtered
              ? "Modifiez les filtres pour voir d'autres entrées."
              : "Les événements et les réparations apparaissent ici dès que la plateforme en signale."
          }
        />
      )}
    </section>
  );
}
