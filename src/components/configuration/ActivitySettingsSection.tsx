"use client";

import { useId, useState, type FormEvent } from "react";
import { Button, Panel } from "@/components/ui";

// Bornes du délai, identiques à celles de la sentinelle : au-delà de dix ans, « Ne jamais supprimer » convient.
const MIN_DAYS = 1;
const MAX_DAYS = 3650;

// Props de la section Activité : délai actuel (null si illisible), droit de modifier et enregistrement.
// onSave rejette une Error dont le message, déjà lisible, est affiché sous le champ.
export interface ActivitySettingsSectionProps {
  retentionDays: number | null;
  canEdit: boolean;
  onSave: (days: number) => Promise<void>;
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

  const help = "Une alerte encore ouverte n'est jamais supprimée.";

  if (!canEdit) {
    return (
      <Panel title="Activité">
        <p className="text-sm">
          {retentionDays === null
            ? "Réservé aux administrateurs."
            : retentionDays === 0
              ? "Les activités résolues ne sont jamais supprimées. Réservé aux administrateurs."
              : `Les activités résolues sont supprimées après ${retentionDays} jours. Réservé aux administrateurs.`}
        </p>
        <p className="text-muted mt-1 text-sm">{help}</p>
      </Panel>
    );
  }

  // Valide les bornes côté navigateur, puis enregistre ; une 422 de l'API est affichée sous le champ.
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const value = never ? 0 : Number(days);
    if (
      !never &&
      (!Number.isInteger(value) || value < MIN_DAYS || value > MAX_DAYS)
    ) {
      setError(`Nombre de jours attendu, de ${MIN_DAYS} à ${MAX_DAYS}.`);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(value);
      setSaved(true);
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : "Enregistrement impossible pour le moment. Réessayez plus tard.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Activité">
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor={daysId} className="font-medium">
            Conserver les activités résolues (jours)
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
          <label htmlFor={neverId}>Ne jamais supprimer</label>
        </div>
        <p className="text-muted text-sm">{help}</p>
        {error ? (
          <p role="alert" className="text-critical text-sm">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="text-sm">
            Réglage enregistré.
          </p>
        ) : null}
        <div>
          <Button type="submit" loading={saving}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Panel>
  );
}
