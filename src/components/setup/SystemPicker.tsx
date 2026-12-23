"use client";

import { useI18n } from "@/i18n/provider";
import { SYSTEMS, type System } from "./system";

// Props du choix du système : système affiché, système détecté (ou null) et changement.
export interface SystemPickerProps {
  value: System;
  detected: System | null;
  onChange: (system: System) => void;
}

// Choix du système dont on affiche les instructions ; le système détecté est signalé, l'utilisateur peut en changer.
export function SystemPicker({ value, detected, onChange }: SystemPickerProps) {
  const { t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("onboarding.systemLabel")}
      className="border-line flex w-fit overflow-hidden rounded-md border text-sm"
    >
      {SYSTEMS.map((system) => {
        const current = system === value;
        const name = t(`onboarding.systems.${system}`);
        return (
          <button
            key={system}
            type="button"
            aria-pressed={current}
            onClick={() => onChange(system)}
            className={`focus-visible:outline-signal px-3 py-1.5 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 ${
              current ? "bg-lagoon text-paper" : "bg-paper hover:bg-mist"
            }`}
          >
            {name}
            {system === detected ? (
              <span
                className={`ml-1 text-xs ${current ? "text-paper/80" : "text-muted"}`}
              >
                ({t("onboarding.detected")})
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
