"use client";

import { Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { TONE_META, type StatusLevel } from "./tones";

// Props de la pastille : un niveau d'état et, si besoin, un libellé plus précis que celui par défaut.
export interface StatusBadgeProps {
  level: StatusLevel;
  label?: string;
  // Version compacte (petits écrans) : la forme seule à l'écran, le mot reste lu par les lecteurs d'écran.
  compact?: boolean;
  // Opération en cours : une roue qui tourne remplace la forme.
  busy?: boolean;
}

// État : une forme propre à chaque niveau, sa couleur et le mot, pour rester lisible sans distinguer les couleurs.
// Pourquoi un texte graphite : le texte colorié serait trop peu contrasté sur fond clair.
export function StatusBadge({
  level,
  label,
  compact = false,
  busy = false,
}: StatusBadgeProps) {
  const { t } = useI18n();
  const meta = TONE_META[level];
  const text = label ?? t(meta.labelKey);
  return (
    <span
      title={compact ? text : undefined}
      className="text-graphite inline-flex items-center gap-2 text-sm font-semibold"
    >
      {busy ? (
        <Loader2
          aria-hidden="true"
          size={16}
          className="text-signal-strong shrink-0 motion-safe:animate-spin"
        />
      ) : (
        <span
          aria-hidden="true"
          className={`size-2.5 shrink-0 ${meta.markClass}`}
        />
      )}
      {compact ? <span className="sr-only">{text}</span> : text}
    </span>
  );
}
