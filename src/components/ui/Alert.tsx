"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "@/i18n/provider";
import { TONE_META, type StatusLevel } from "./tones";

// Niveaux d'alerte : les quatre niveaux d'état, sans « inconnu » qui n'a pas de sens dans un message.
export type AlertLevel = Exclude<StatusLevel, "unknown">;

// Props de l'alerte : niveau, titre facultatif, message, et fermeture optionnelle.
export interface AlertProps {
  level: AlertLevel;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
}

// Alerte en ligne : icône, mot du niveau et couleur ; annoncée en alerte seulement si elle est critique.
// Pourquoi role="alert" réservé au critique : un message d'information ne doit pas interrompre la lecture.
export function Alert({ level, title, children, onDismiss }: AlertProps) {
  const { t } = useI18n();
  const meta = TONE_META[level];
  const Icon = meta.icon;
  return (
    <div
      role={level === "critical" ? "alert" : "status"}
      className={`border-line bg-paper text-graphite flex items-start gap-3 rounded-md border border-l-4 p-4 ${meta.accentClass}`}
    >
      <Icon
        aria-hidden="true"
        size={20}
        className={`mt-0.5 shrink-0 ${meta.iconClass}`}
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          <span className="sr-only">
            {t("tone.prefix", { tone: t(meta.labelKey) })}
          </span>
          {title ?? t(meta.labelKey)}
        </p>
        <div className="mt-1 text-sm">{children}</div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("common.closeMessage")}
          className="text-muted hover:bg-mist hover:text-graphite focus-visible:outline-signal rounded-md p-1 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <X aria-hidden="true" size={16} />
        </button>
      ) : null}
    </div>
  );
}
