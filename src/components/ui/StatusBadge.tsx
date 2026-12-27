"use client";

import { useI18n } from "@/i18n/provider";
import { TONE_META, type StatusLevel } from "./tones";

// Props de la pastille : un niveau d'état et, si besoin, un libellé plus précis que celui par défaut.
export interface StatusBadgeProps {
  level: StatusLevel;
  label?: string;
  // Version compacte (petits écrans) : l'icône seule à l'écran, le mot reste lu par les lecteurs d'écran.
  compact?: boolean;
}

// Pastille d'état : icône, mot et couleur ensemble, pour rester lisible sans distinguer les couleurs.
// Pourquoi un fond teinté et un texte graphite : le texte colorié serait trop peu contrasté sur fond clair.
export function StatusBadge({
  level,
  label,
  compact = false,
}: StatusBadgeProps) {
  const { t } = useI18n();
  const meta = TONE_META[level];
  const Icon = meta.icon;
  const text = label ?? t(meta.labelKey);
  return (
    <span
      title={compact ? text : undefined}
      className={`text-graphite inline-flex items-center gap-1.5 rounded-full border text-sm font-medium ${meta.badgeClass} ${compact ? "p-1" : "px-2.5 py-0.5"}`}
    >
      <Icon aria-hidden="true" size={16} className={meta.iconClass} />
      {compact ? <span className="sr-only">{text}</span> : text}
    </span>
  );
}
