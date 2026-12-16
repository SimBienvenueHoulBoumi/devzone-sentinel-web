import { Boxes, Inbox } from "lucide-react";
import { notFound } from "next/navigation";
import {
  Alert,
  Breadcrumbs,
  Button,
  EmptyState,
  Flashbar,
  Panel,
  Skeleton,
  StatusBadge,
} from "@/components/ui";
import { KitInteractive } from "./KitInteractive";

// Page de démonstration du kit : visible seulement en développement, introuvable en production.
// Pourquoi notFound en production : le kit n'est pas une page de l'application, elle ne doit pas être publiée.
export default function KitPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Kit de composants</h1>
        <p className="text-muted mt-1 text-sm">
          Chaque composant dans ses états. Page disponible uniquement en
          développement.
        </p>
      </div>

      <Panel title="Boutons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Principal</Button>
          <Button variant="secondary">Secondaire</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="ghost">Discret</Button>
          <Button size="sm">Petit</Button>
          <Button loading>En cours</Button>
          <Button disabled>Désactivé</Button>
        </div>
      </Panel>

      <Panel title="États">
        <div className="flex flex-wrap gap-3">
          <StatusBadge level="ok" />
          <StatusBadge level="warning" />
          <StatusBadge level="critical" />
          <StatusBadge level="info" />
          <StatusBadge level="unknown" />
        </div>
      </Panel>

      <Panel title="Alertes">
        <div className="flex flex-col gap-3">
          <Alert level="info">Information : aucune action requise.</Alert>
          <Alert level="ok" title="Opération réussie">
            Le redémarrage est terminé.
          </Alert>
          <Alert level="warning">
            Un message d&apos;avertissement reste en place.
          </Alert>
          <Alert level="critical" title="Panne">
            Une application ne répond plus.
          </Alert>
        </div>
      </Panel>

      <Panel title="Bandeau d'alertes">
        <Flashbar
          items={[
            {
              id: "demo-info",
              level: "info",
              message: "Bandeau de la page, en haut du contenu.",
            },
          ]}
        />
      </Panel>

      <Panel title="Fil d'Ariane">
        <Breadcrumbs
          items={[
            { label: "Supervision", href: "/supervision" },
            { label: "Applications" },
          ]}
        />
      </Panel>

      <Panel title="Chargement">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Panel>

      <Panel title="État vide">
        <EmptyState
          icon={Inbox}
          title="Aucune application supervisée"
          description="Les applications apparaissent dès qu'elles sont déclarées sur le cluster."
          action={<Button variant="secondary">Actualiser</Button>}
        />
      </Panel>

      <Panel title="Icône de référence">
        <div className="text-muted flex items-center gap-3 text-sm">
          <Boxes aria-hidden="true" size={20} />
          Icônes en 16 ou 20 px, toujours accompagnées d&apos;un libellé
          accessible.
        </div>
      </Panel>

      <KitInteractive />
    </div>
  );
}
