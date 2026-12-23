// Formats de date de la supervision, dans la langue de la page (français par défaut). Fonctions pures : testables sans rendu, et identiques partout.

import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from "@/i18n";

// Unités de la date relative, de la plus grande à la plus petite, avec leur nombre de secondes.
const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
  ["second", 1],
];

// Date relative à un instant donné (« il y a 5 minutes »), la forme courte que lit l'opérateur.
// Pourquoi pas la date exacte ici : elle est en infobulle, le libellé relatif dit « depuis quand » d'un coup d'œil.
export function formatRelativeTime(
  date: Date,
  now: Date,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const formatter = new Intl.RelativeTimeFormat(LOCALE_TAGS[locale], {
    numeric: "auto",
  });
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000);
  for (const [unit, seconds] of RELATIVE_UNITS) {
    if (Math.abs(diffSeconds) >= seconds || unit === "second") {
      return formatter.format(Math.round(diffSeconds / seconds), unit);
    }
  }
  return formatter.format(diffSeconds, "second");
}

// Date et heure complètes, à la seconde : la référence exacte pour un diagnostic.
// Pourquoi la seconde : une réparation se lit à la seconde près quand on corrèle des incidents.
export function formatExactDate(
  date: Date,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

// Heure seule (« 14:32:05 »), pour indiquer le moment de la dernière mise à jour.
// Pourquoi l'heure seule : le jour de la mise à jour est évident, seule l'heure renseigne sur la fraîcheur.
export function formatTime(
  date: Date,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    timeStyle: "medium",
  }).format(date);
}
