import { StatusBadge } from "@/components/ui";
import type { SupervisedApp } from "@/models";
import { formatExactDate } from "./format";

// Props des faits d'une application : l'application à décrire.
export interface AppFactsProps {
  app: SupervisedApp;
}

// Faits d'une application : état, type, raison, depuis quand et réparations de la dernière heure.
// Pourquoi un composant partagé : le panneau de détail et la page de détail montrent exactement les mêmes informations.
export function AppFacts({ app }: AppFactsProps) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
      <dt className="text-muted">État</dt>
      <dd>
        {app.healthy ? (
          <StatusBadge level="ok" />
        ) : (
          <StatusBadge level="critical" label="En erreur" />
        )}
      </dd>
      <dt className="text-muted">Type</dt>
      <dd>{app.kind}</dd>
      <dt className="text-muted">Raison</dt>
      <dd>{app.reason || "Aucune raison renseignée"}</dd>
      <dt className="text-muted">Depuis</dt>
      <dd>{formatExactDate(app.since)}</dd>
      <dt className="text-muted">Réparations (1 h)</dt>
      <dd>{app.repairsLastHour}</dd>
    </dl>
  );
}
