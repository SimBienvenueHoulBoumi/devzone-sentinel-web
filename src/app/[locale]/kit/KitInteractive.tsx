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
import type { MessageKey, Translator } from "@/i18n";
import { useI18n } from "@/i18n/provider";

// Ligne de démonstration du tableau.
interface DemoRow {
  name: string;
  count: number;
  state: "ok" | "critical";
}

// Lignes fictives : aucune donnée réelle n'entre dans la page de démonstration.
// Noms de produits identiques dans toutes les langues ; « Registre » est traduit à l'affichage.
const DEMO_ROWS: DemoRow[] = [
  { name: "Grafana", count: 0, state: "ok" },
  { name: "Gitea", count: 3, state: "critical" },
  { name: "registry", count: 1, state: "ok" },
];

// Nom affiché d'une ligne de démonstration.
function demoName(row: DemoRow, t: Translator["t"]): string {
  return row.name === "registry" ? t("kit.registry") : row.name;
}

// Colonnes du tableau de démonstration : tri sur le nom et le compteur, rendu d'un état.
function demoColumns(t: Translator["t"]): TableColumn<DemoRow>[] {
  return [
    {
      key: "name",
      header: t("kit.name"),
      cell: (row) => demoName(row, t),
      sortValue: (row) => demoName(row, t),
    },
    {
      key: "count",
      header: t("kit.repairs"),
      cell: (row) => row.count,
      sortValue: (row) => row.count,
      align: "right",
    },
    {
      key: "state",
      header: t("kit.state"),
      cell: (row) => <StatusBadge level={row.state} />,
    },
  ];
}

// Onglets de démonstration.
const DEMO_TABS: { id: string; labelKey: MessageKey }[] = [
  { id: "resume", labelKey: "kit.tabSummary" },
  { id: "detail", labelKey: "kit.tabDetail" },
];

// Démonstration des composants interactifs ; ils vivent côté client pour leurs états (ouverture, focus, notifications).
// Pourquoi pas de fournisseur ici : la mise en page racine fournit déjà le système de notifications.
export function KitInteractive() {
  const { t } = useI18n();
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
      title: t("kit.restartStarted"),
      message: t("kit.restarting", { name: "Gitea" }),
    });
  }

  return (
    <>
      <Panel title={t("kit.overlays")}>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            {t("kit.openModal")}
          </Button>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            {t("kit.openDrawer")}
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            {t("kit.restart", { name: "Gitea" })}
          </Button>
        </div>
      </Panel>

      <Panel title={t("kit.notifications")}>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={() =>
              notify({
                tone: "ok",
                title: t("kit.saved"),
                message: t("kit.autoDismiss"),
              })
            }
          >
            {t("kit.success")}
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              notify({
                tone: "info",
                title: t("kit.information"),
                message: t("kit.autoDismiss"),
              })
            }
          >
            {t("kit.information")}
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              notify({
                tone: "critical",
                title: t("kit.failure"),
                message: t("kit.sticky"),
              })
            }
          >
            {t("kit.error")}
          </Button>
        </div>
      </Panel>

      <Panel title={t("kit.tabs")}>
        <Tabs
          items={DEMO_TABS.map((item) => ({
            id: item.id,
            label: t(item.labelKey),
          }))}
          activeId={tab}
          onChange={setTab}
          label={t("kit.demoViews")}
        />
        <p className="mt-4 text-sm">
          {t(tab === "resume" ? "kit.summaryView" : "kit.detailView")}
        </p>
      </Panel>

      <Panel title={t("kit.table")}>
        <Table
          caption={t("kit.demoApps")}
          columns={demoColumns(t)}
          rows={DEMO_ROWS}
          getRowKey={(row) => row.name}
          filterText={(row) => row.name}
        />
      </Panel>

      <Modal
        open={modalOpen}
        title={t("kit.modalTitle")}
        onClose={() => setModalOpen(false)}
      >
        <p className="text-sm">{t("kit.modalText")}</p>
      </Modal>
      <Drawer
        open={drawerOpen}
        title={t("kit.drawerTitle")}
        onClose={() => setDrawerOpen(false)}
      >
        <p className="text-sm">{t("kit.drawerText")}</p>
      </Drawer>
      <ConfirmDialog
        open={confirmOpen}
        title={t("kit.confirmTitle", { name: "Gitea" })}
        description={t("kit.confirmText")}
        confirmLabel={t("kit.confirm")}
        tone="danger"
        onConfirm={simulateRestart}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
