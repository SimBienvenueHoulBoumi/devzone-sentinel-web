"use client";

import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  Panel,
  StatusBadge,
  type StatusLevel,
} from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { RepairMode } from "@/models/repairs";

const MODES: Record<
  RepairMode,
  { level: StatusLevel; labelKey: MessageKey; textKey: MessageKey }
> = {
  active: {
    level: "ok",
    labelKey: "health.mode.active",
    textKey: "health.mode.activeText",
  },
  "dry-run": {
    level: "info",
    labelKey: "health.mode.simulation",
    textKey: "health.mode.simulationText",
  },
  off: {
    level: "warning",
    labelKey: "health.mode.off",
    textKey: "health.mode.offText",
  },
};

export interface RepairModePanelProps {
  mode: RepairMode;
  busy: boolean;
  onChange: (mode: RepairMode) => Promise<unknown>;
}

// Mode des réparations, toujours visible, et ses commandes.
// Pourquoi « Pause » sans confirmation : arrêter est le choix sûr, il doit être immédiat ; seul le passage en
// automatique demande un accord.
export function RepairModePanel({
  mode,
  busy,
  onChange,
}: RepairModePanelProps) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  // Mode demandé en dernier : son bouton seul montre l'attente.
  const [asked, setAsked] = useState<RepairMode | null>(null);
  const waiting = (wanted: RepairMode) => busy && asked === wanted;
  const ask = (wanted: RepairMode) => {
    setAsked(wanted);
    return onChange(wanted);
  };
  const meta = MODES[mode] ?? MODES["dry-run"];

  return (
    <Panel
      title={t("health.mode.title")}
      actions={
        <>
          {mode !== "dry-run" ? (
            <Button
              variant="secondary"
              disabled={busy}
              loading={waiting("dry-run")}
              onClick={() => void ask("dry-run")}
            >
              {t("health.mode.simulate")}
            </Button>
          ) : null}
          {mode !== "active" ? (
            <Button
              variant="secondary"
              disabled={busy}
              loading={waiting("active")}
              onClick={() => setConfirming(true)}
            >
              {t("health.mode.activate")}
            </Button>
          ) : null}
          {mode !== "off" ? (
            <Button
              disabled={busy}
              loading={waiting("off")}
              onClick={() => void ask("off")}
            >
              {t("health.mode.pause")}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge level={meta.level} label={t(meta.labelKey)} />
        <p className="text-sm">{t(meta.textKey)}</p>
      </div>
      <ConfirmDialog
        open={confirming}
        title={t("health.mode.confirmTitle")}
        description={t("health.mode.confirmText")}
        confirmLabel={t("health.mode.activate")}
        loading={busy}
        onConfirm={() => void ask("active").finally(() => setConfirming(false))}
        onCancel={() => setConfirming(false)}
      />
    </Panel>
  );
}
