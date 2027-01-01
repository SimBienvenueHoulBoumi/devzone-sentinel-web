"use client";

import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import {
  AUTOMATIC_SETTINGS,
  type BaseModuleStatus,
  type ServiceSettings,
} from "@/models";
import { formatDuration, idleChoices } from "./service-memory";

// Props du réglage d'un service : son état, son nom affiché, si l'agent gère la mémoire de lui-même, et les deux
// demandes possibles.
export interface ServiceSettingsDialogProps {
  module: BaseModuleStatus;
  service: string;
  managed: boolean;
  onCancel: () => void;
  onSleep: () => void;
  onSave: (settings: ServiceSettings) => void;
}

// Réglages de mémoire d'un service : veille tout de suite, veille automatique, mode économe s'il en a un.
// Un agent plus ancien ne connaît que la veille demandée à la main.
export function ServiceSettingsDialog({
  module,
  service,
  managed,
  onCancel,
  onSleep,
  onSave,
}: ServiceSettingsDialogProps) {
  const { t, tag } = useI18n();
  const [automatic, setAutomatic] = useState(module.automatic === true);
  const [idleAfter, setIdleAfter] = useState(module.idleAfter ?? 0);
  const [economy, setEconomy] = useState(module.economy === true);
  const tunable = module.idleAfter !== undefined;
  const changed =
    automatic !== (module.automatic === true) ||
    (!automatic &&
      (idleAfter !== (module.idleAfter ?? 0) ||
        economy !== (module.economy === true)));
  return (
    <Modal open title={t("memory.title", { service })} onClose={onCancel}>
      <form
        className="flex flex-col gap-6 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(automatic ? AUTOMATIC_SETTINGS : { idleAfter, economy });
        }}
      >
        {module.asleep ? null : (
          <div className="flex flex-col items-start gap-2">
            <p className="text-base">{t("memory.sleepText", { service })}</p>
            <Button size="sm" variant="secondary" onClick={onSleep}>
              {t("memory.sleepNow")}
            </Button>
          </div>
        )}
        {tunable ? (
          <label className="flex flex-col gap-1">
            <span className="font-semibold">{t("memory.automatic")}</span>
            <select
              value={automatic ? "auto" : idleAfter}
              onChange={(event) => {
                const { value } = event.target;
                setAutomatic(value === "auto");
                if (value !== "auto") {
                  setIdleAfter(Number(value));
                }
              }}
              className="border-line bg-surface focus-visible:outline-signal h-10 rounded-md border px-3 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {managed ? (
                <option value="auto">{t("memory.managed")}</option>
              ) : null}
              {idleChoices(module.idleAfter ?? 0).map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds === 0
                    ? t("memory.never")
                    : t("memory.after", {
                        duration: formatDuration(seconds, tag),
                      })}
                </option>
              ))}
            </select>
            <span className="text-muted">{t("memory.automaticText")}</span>
          </label>
        ) : null}
        {module.canEconomize && !automatic ? (
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={economy}
              onChange={(event) => setEconomy(event.target.checked)}
              className="accent-signal-strong mt-1"
            />
            <span>
              <span className="block font-semibold">{t("memory.economy")}</span>
              <span className="text-muted block">
                {t("memory.economyText", { service })}
              </span>
            </span>
          </label>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          {tunable ? (
            <Button type="submit" disabled={!changed}>
              {t("memory.save")}
            </Button>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
