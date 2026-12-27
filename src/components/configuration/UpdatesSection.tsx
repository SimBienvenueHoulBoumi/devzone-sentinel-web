"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  ConfirmDialog,
  Panel,
  StatusBadge,
  Table,
  type TableColumn,
} from "@/components/ui";
import type { MessageKey, Translator } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { UpdatesStatus } from "@/models/updates";

// Ligne du tableau des versions : une pièce de la plateforme (console, interface, agent d'un cluster).
interface VersionRow {
  key: string;
  name: string;
  current: string;
  available: string;
  update: boolean;
  // Agent déconnecté : aucune mise à jour possible tant qu'il ne revient pas.
  offline: boolean;
}

// Lignes du tableau, dans l'ordre de la mise à jour : agents, interface, console.
export function versionRows(
  status: UpdatesStatus,
  t: Translator["t"],
): VersionRow[] {
  return [
    ...status.agents.map((agent) => ({
      key: `agent-${agent.clusterId}`,
      name: t("updates.agentOf", { cluster: agent.cluster }),
      current: agent.current,
      available: agent.available,
      update: agent.update,
      offline: !agent.connected,
    })),
    { key: "web", name: t("updates.web"), ...status.web, offline: false },
    {
      key: "console",
      name: t("updates.console"),
      ...status.console,
      offline: false,
    },
  ];
}

// Props de la section : état lu (null pendant la lecture), mise à jour en cours, échec, et lancement.
export interface UpdatesSectionProps {
  status: UpdatesStatus | null;
  unavailable: boolean;
  applying: boolean;
  applyError: MessageKey | null;
  onApply: () => Promise<boolean>;
}

// Section « Mises à jour » de la page Configuration : versions en service et disponibles, bouton de mise à jour.
// Pourquoi une confirmation : la mise à jour redémarre les agents puis la console ; l'administrateur choisit le moment.
export function UpdatesSection({
  status,
  unavailable,
  applying,
  applyError,
  onApply,
}: UpdatesSectionProps) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  const columns: TableColumn<VersionRow>[] = [
    { key: "name", header: t("updates.component"), cell: (row) => row.name },
    {
      key: "current",
      header: t("updates.current"),
      cell: (row) => row.current || "—",
    },
    {
      key: "available",
      header: t("updates.available"),
      cell: (row) => row.available || "—",
    },
    {
      key: "state",
      header: t("updates.state"),
      cell: (row) =>
        row.offline ? (
          <StatusBadge level="unknown" label={t("updates.offline")} />
        ) : row.update ? (
          <StatusBadge level="info" label={t("updates.updateAvailable")} />
        ) : (
          <StatusBadge level="ok" label={t("updates.upToDate")} />
        ),
    },
  ];

  const confirm = async () => {
    setSending(true);
    const started = await onApply();
    setSending(false);
    if (started) {
      setConfirming(false);
    }
  };

  return (
    <Panel
      title={t("updates.title")}
      actions={
        status?.available && !applying ? (
          <Button onClick={() => setConfirming(true)}>
            {t("updates.apply")}
          </Button>
        ) : null
      }
    >
      <div id="updates" className="flex flex-col gap-4">
        {applying ? (
          <Alert level="info" title={t("updates.applyingTitle")}>
            {t("updates.applyingText")}
          </Alert>
        ) : null}
        {applyError ? (
          <Alert level="critical" title={t("updates.failedTitle")}>
            {t(applyError)}
          </Alert>
        ) : null}
        {status ? (
          <>
            <p className="text-sm">
              {status.available
                ? t("updates.availableText")
                : t("updates.upToDateText")}
            </p>
            <Table
              caption={t("updates.caption")}
              columns={columns}
              rows={versionRows(status, t)}
              getRowKey={(row) => row.key}
            />
          </>
        ) : unavailable ? (
          <Alert level="warning" title={t("updates.unavailable")}>
            {t("updates.unavailableText")}
          </Alert>
        ) : (
          <p className="text-muted text-sm">{t("updates.loading")}</p>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        title={t("updates.confirmTitle")}
        description={t("updates.confirmText")}
        confirmLabel={t("updates.apply")}
        loading={sending}
        onConfirm={() => void confirm()}
        onCancel={() => setConfirming(false)}
      />
    </Panel>
  );
}
