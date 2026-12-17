"use client";

import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  Drawer,
  Modal,
  Panel,
  StatusBadge,
  Table,
  Tabs,
  useToast,
  type TableColumn,
} from "@/components/ui";

// Ligne de démonstration du tableau.
interface DemoRow {
  name: string;
  count: number;
  state: "ok" | "critical";
}

// Lignes fictives : aucune donnée réelle n'entre dans la page de démonstration.
const DEMO_ROWS: DemoRow[] = [
  { name: "Grafana", count: 0, state: "ok" },
  { name: "Gitea", count: 3, state: "critical" },
  { name: "Registre", count: 1, state: "ok" },
];

// Colonnes du tableau de démonstration : tri sur le nom et le compteur, rendu d'un état.
const DEMO_COLUMNS: TableColumn<DemoRow>[] = [
  {
    key: "name",
    header: "Nom",
    cell: (row) => row.name,
    sortValue: (row) => row.name,
  },
  {
    key: "count",
    header: "Réparations",
    cell: (row) => row.count,
    sortValue: (row) => row.count,
    align: "right",
  },
  {
    key: "state",
    header: "État",
    cell: (row) => <StatusBadge level={row.state} />,
  },
];

// Onglets de démonstration.
const DEMO_TABS = [
  { id: "resume", label: "Résumé" },
  { id: "detail", label: "Détail" },
];

// Démonstration des composants interactifs ; ils vivent côté client pour leurs états (ouverture, focus, notifications).
// Pourquoi pas de fournisseur ici : la mise en page racine fournit déjà le système de notifications.
export function KitInteractive() {
  const { notify } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [tab, setTab] = useState("resume");

  // Pourquoi une action simulée : la démo montre le retour utilisateur sans toucher à l'API.
  function simulateRestart() {
    setConfirmOpen(false);
    notify({
      tone: "ok",
      title: "Redémarrage lancé",
      message: "Gitea redémarre.",
    });
  }

  return (
    <>
      <Panel title="Modale, panneau et confirmation">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Ouvrir la modale
          </Button>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            Ouvrir le panneau
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Redémarrer Gitea
          </Button>
        </div>
      </Panel>

      <Panel title="Notifications">
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={() =>
              notify({
                tone: "ok",
                title: "Enregistré",
                message: "Disparaît seul.",
              })
            }
          >
            Succès
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              notify({
                tone: "info",
                title: "Information",
                message: "Disparaît seul.",
              })
            }
          >
            Information
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              notify({
                tone: "critical",
                title: "Échec",
                message: "Reste jusqu'à fermeture.",
              })
            }
          >
            Erreur
          </Button>
        </div>
      </Panel>

      <Panel title="Onglets">
        <Tabs
          items={DEMO_TABS}
          activeId={tab}
          onChange={setTab}
          label="Vues de démonstration"
        />
        <p className="mt-4 text-sm">
          {tab === "resume" ? "Vue résumée." : "Vue détaillée."}
        </p>
      </Panel>

      <Panel title="Tableau">
        <Table
          caption="Applications de démonstration"
          columns={DEMO_COLUMNS}
          rows={DEMO_ROWS}
          getRowKey={(row) => row.name}
          filterText={(row) => row.name}
        />
      </Panel>

      <Modal
        open={modalOpen}
        title="Détail de l'application"
        onClose={() => setModalOpen(false)}
      >
        <p className="text-sm">
          Contenu de la modale. Tab reste dans la boîte, Échap la ferme.
        </p>
      </Modal>
      <Drawer
        open={drawerOpen}
        title="Détail latéral"
        onClose={() => setDrawerOpen(false)}
      >
        <p className="text-sm">
          Panneau latéral pour le détail d&apos;un élément.
        </p>
      </Drawer>
      <ConfirmDialog
        open={confirmOpen}
        title="Redémarrer Gitea ?"
        description="Le service sera indisponible quelques secondes."
        confirmLabel="Redémarrer"
        tone="danger"
        onConfirm={simulateRestart}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
