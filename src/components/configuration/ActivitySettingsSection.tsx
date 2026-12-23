"use client";

import { useId, useState, type SubmitEvent } from "react";
import { Button, Panel } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";

// Bornes du délai, identiques à celles de la sentinelle : au-delà de dix ans, « Ne jamais supprimer » convient.
const MIN_DAYS = 1;
const MAX_DAYS = 3650;

// Props de la section Activité : délai actuel (null si illisible), droit de modifier et enregistrement.
// onSave rejette une Error dont le message, déjà lisible, est affiché sous le champ.
export interface ActivitySettingsSectionProps {
  retentionDays: number | null;
  canEdit: boolean;
  // Renvoie null si l'enregistrement a réussi, sinon la clé du message d'échec à afficher.
  onSave: (days: number) => Promise<MessageKey | null>;
}

// Classe des champs, alignée sur les autres formulaires de l'interface.
const inputClass =
  "border-line bg-paper text-graphite focus-visible:outline-signal h-10 w-32 rounded-md border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";

// Section « Activité » de la page Configuration : délai de conservation des activités résolues.
// Pourquoi « Ne jamais supprimer » à part : 0 jour n'est pas lisible comme « jamais » dans un champ numérique.
export function ActivitySettingsSection({
  retentionDays,
  canEdit,
  onSave,
}: ActivitySettingsSectionProps) {
  const { t, tp } = useI18n();
  const daysId = useId();
  const neverId = useId();
  const initialNever = retentionDays === 0;
  const [never, setNever] = useState(initialNever);
  const [days, setDays] = useState(
    initialNever || retentionDays === null ? "7" : String(retentionDays),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const help = t("settings.help");

  if (!canEdit) {
    return (
      <Panel title={t("settings.title")}>
        <p className="text-sm">
          {retentionDays === null
            ? t("settings.adminOnly")
            : retentionDays === 0
              ? t("settings.neverReadOnly")
              : tp("settings.daysReadOnly", retentionDays)}
        </p>
        <p className="text-muted mt-1 text-sm">{help}</p>
      </Panel>
    );
  }

  // Valide les bornes côté navigateur, puis enregistre ; une 422 de l'API est affichée sous le champ.
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const value = never ? 0 : Number(days);
    if (
      !never &&
      (!Number.isInteger(value) || value < MIN_DAYS || value > MAX_DAYS)
    ) {
      setError(t("settings.range", { min: MIN_DAYS, max: MAX_DAYS }));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const failure = await onSave(value);
      if (failure) {
        setError(t(failure));
      } else {
        setSaved(true);
      }
    } catch {
      setError(t("settings.failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title={t("settings.title")}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor={daysId} className="font-medium">
            {t("settings.days")}
          </label>
          <input
            id={daysId}
            type="number"
            min={MIN_DAYS}
            max={MAX_DAYS}
            step={1}
            value={days}
            disabled={never}
            onChange={(e) => setDays(e.target.value)}
            className={`${inputClass} ${error ? "border-critical" : ""}`}
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            id={neverId}
            type="checkbox"
            checked={never}
            onChange={(e) => setNever(e.target.checked)}
          />
          <label htmlFor={neverId}>{t("settings.never")}</label>
        </div>
        <p className="text-muted text-sm">{help}</p>
        {error ? (
          <p role="alert" className="text-critical text-sm">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="text-sm">
            {t("settings.saved")}
          </p>
        ) : null}
        <div>
          <Button type="submit" loading={saving}>
            {t("settings.save")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
