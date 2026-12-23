import { LOCALE_TAGS, type Locale } from "./config";
import { dictionaries } from "./messages";
import type { fr } from "./messages/fr";

// Formes plurielles d'un texte : « other » obligatoire, « one » et « zero » au besoin.
export interface PluralForms {
  zero?: string;
  one?: string;
  other: string;
}

// Forme d'un dictionnaire, tirée du dictionnaire français : chaque langue doit fournir exactement les mêmes clés.
// Pourquoi élargir en string : les autres langues ont leurs propres textes, seule la structure est imposée.
type Widen<T> = T extends string
  ? string
  : T extends { other: string }
    ? PluralForms
    : { [K in keyof T]: Widen<T[K]> };

export type Messages = Widen<typeof fr>;

// Chemins « a.b.c » des textes simples et des textes au pluriel : une clé inconnue échoue à la vérification des types.
type TextKeys<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends { other: string }
      ? never
      : TextKeys<T[K], `${P}${K}.`>;
}[keyof T & string];

type PluralKeys<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? never
    : T[K] extends { other: string }
      ? `${P}${K}`
      : PluralKeys<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = TextKeys<typeof fr>;
export type PluralKey = PluralKeys<typeof fr>;

// Valeurs à insérer dans un texte, à la place de « {nom} ».
export type MessageValues = Record<string, string | number>;

export interface Translator {
  locale: Locale;
  // Étiquette BCP 47 de la langue, pour Intl.
  tag: string;
  t: (key: MessageKey, values?: MessageValues) => string;
  // Texte accordé au nombre « count », disponible dans le texte sous « {count} ».
  tp: (key: PluralKey, count: number, values?: MessageValues) => string;
}

function lookup(messages: Messages, key: string): unknown {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    node = (node as Record<string, unknown> | undefined)?.[part];
  }
  return node;
}

// Remplace « {nom} » par sa valeur ; un nombre est écrit selon la langue (séparateurs).
function interpolate(
  text: string,
  values: MessageValues | undefined,
  numbers: Intl.NumberFormat,
): string {
  if (!values) {
    return text;
  }
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      return match;
    }
    return typeof value === "number" ? numbers.format(value) : value;
  });
}

const cache = new Map<Locale, Translator>();

// Traducteur d'une langue. Une clé absente renvoie la clé elle-même : visible à l'écran, jamais un plantage.
export function createTranslator(locale: Locale): Translator {
  const cached = cache.get(locale);
  if (cached) {
    return cached;
  }
  const messages = dictionaries[locale];
  const tag = LOCALE_TAGS[locale];
  const numbers = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  const plurals = new Intl.PluralRules(tag);
  const translator: Translator = {
    locale,
    tag,
    t: (key, values) => {
      const text = lookup(messages, key);
      return typeof text === "string"
        ? interpolate(text, values, numbers)
        : key;
    },
    tp: (key, count, values) => {
      const forms = lookup(messages, key) as PluralForms | undefined;
      if (!forms) {
        return key;
      }
      const rule = plurals.select(count);
      const text =
        (count === 0 ? forms.zero : undefined) ??
        (rule === "one" ? forms.one : undefined) ??
        forms.other;
      return interpolate(text, { ...values, count }, numbers);
    },
  };
  cache.set(locale, translator);
  return translator;
}
