"use client";

import { useI18n } from "@/i18n/provider";
import { TONE_META, type StatusLevel } from "./tones";

// Props de la pastille : un niveau d'état et, si besoin, un libellé plus précis que celui par défaut.
export interface StatusBadgeProps {
  level: StatusLevel;
  label?: string;
  // Version compacte (petits écrans) : la forme seule à l'écran, le mot reste lu par les lecteurs d'écran.
  compact?: boolean;
}

// État : une forme propre à chaque niveau, sa couleur et le mot, pour rester lisible sans distinguer les couleurs.
// Pourquoi un texte graphite : le texte colorié serait trop peu contrasté sur fond clair.
export function StatusBadge({
  level,
  label,
  compact = false,
}: StatusBadgeProps) {
  const { t } = useI18n();
  const meta = TONE_META[level];
  const text = label ?? t(meta.labelKey);
  return (
    <span
      title={compact ? text : undefined}
      className="text-graphite inline-flex items-center gap-2 text-sm font-semibold"
    >
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 ${meta.markClass}`}
      />
      {compact ? <span className="sr-only">{text}</span> : text}
    </span>
  );
}
