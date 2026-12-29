"use client";

import { LOCALES } from "@/i18n";
import { changeLocale, useI18n } from "@/i18n/provider";

// Choix de la langue : un bouton par langue, code court à l'écran, nom complet lu par les lecteurs d'écran.
// Pourquoi des boutons et pas une liste : deux langues tiennent dans la barre, le choix se fait en un clic.
export function LanguageSwitcher() {
  const { locale, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("topbar.language")}
      className="border-line bg-paper flex overflow-hidden rounded-md border text-xs font-semibold"
    >
      {LOCALES.map((code) => {
        const current = code === locale;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={current}
            aria-label={t(`languages.${code}`)}
            onClick={() => {
              if (!current) {
                changeLocale(code);
              }
            }}
            className={`focus-visible:outline-signal px-2 py-1 uppercase focus-visible:outline-2 focus-visible:-outline-offset-2 ${
              current
                ? "bg-shell-active text-graphite"
                : "text-muted hover:bg-shell"
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
