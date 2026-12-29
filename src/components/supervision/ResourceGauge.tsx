"use client";

import { StatusBadge } from "@/components/ui";
import { TONE_META } from "@/components/ui/tones";
import { useI18n } from "@/i18n/provider";
import { formatMetricValue, gaugeLevel } from "./metrics-format";

// Props de la jauge : nom de la ressource et pourcentage courant (null si inconnu).
export interface ResourceGaugeProps {
  label: string;
  percent: number | null;
}

// Jauge de pourcentage d'un nœud : barre à la couleur du niveau, valeur chiffrée et pastille (icône et mot, pas la couleur seule).
// Pourquoi role="meter" : un lecteur d'écran annonce la valeur et son échelle, pas seulement une barre décorative.
// Pourquoi la largeur en style : la longueur de la barre est une donnée, Tailwind ne peut pas la générer à l'exécution.
export function ResourceGauge({ label, percent }: ResourceGaugeProps) {
  const { t, locale } = useI18n();
  const level = gaugeLevel(percent);
  const clamped = percent === null ? 0 : Math.min(Math.max(percent, 0), 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-medium">{label}</p>
        <StatusBadge level={level} compact />
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent === null ? undefined : Math.round(clamped)}
        aria-valuetext={
          percent === null
            ? t("supervision.unknownValue")
            : formatMetricValue(clamped, "percent", locale)
        }
        className="bg-line h-2 w-full overflow-hidden rounded-full"
      >
        <div
          className={`h-full rounded-full ${TONE_META[level].barClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <p className="text-2xl font-semibold tabular-nums">
        {percent === null ? "—" : formatMetricValue(clamped, "percent", locale)}
      </p>
    </div>
  );
}
