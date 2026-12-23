// Langues de l'interface. Ajouter une langue : un dictionnaire dans messages/, puis son code ici et dans messages/index.ts.

export const LOCALES = ["fr", "en"] as const;

export type Locale = (typeof LOCALES)[number];

// Langue par défaut : la console est d'abord française.
export const DEFAULT_LOCALE: Locale = "fr";

// Cookie qui garde le choix de langue d'une visite à l'autre.
// Pourquoi un cookie et pas le stockage local : le serveur le lit, la page arrive déjà dans la bonne langue, sans clignotement.
export const LOCALE_COOKIE = "devzone-locale";

// Durée de vie du choix : un an, renouvelée à chaque changement.
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// Étiquette BCP 47 pour Intl (dates, nombres, pluriels) de chaque langue.
export const LOCALE_TAGS: Record<Locale, string> = {
  fr: "fr-FR",
  en: "en-GB",
};

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && (LOCALES as readonly string[]).includes(value)
  );
}

// Langue valide, ou la langue par défaut pour toute valeur absente ou inconnue.
export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

// Chemin visible d'une page : sans le segment interne de langue (« /fr/activite » → « /activite »).
// Pourquoi : la coque statique est rendue sous le chemin interne ; le client ne doit pas le voir autrement que le serveur.
export function visiblePath(pathname: string): string {
  const [, first, ...rest] = pathname.split("/");
  return isLocale(first) ? `/${rest.join("/")}` : pathname;
}
