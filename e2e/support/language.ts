import { dictionaries } from "../../src/i18n/messages";
import type { Locale } from "../../src/i18n/config";

// Textes propres à une langue : présents dans son dictionnaire, absents de toutes les autres langues.
// Pourquoi ce filtre : « Configuration » ou « Information » s'écrivent pareil en français et en anglais.
export function textsOnlyIn(locale: Locale): string[] {
  const collect = (node: unknown, into: string[] = []): string[] => {
    if (typeof node === "string") {
      into.push(node);
    } else if (node && typeof node === "object") {
      Object.values(node).forEach((child) => collect(child, into));
    }
    return into;
  };
  const others = new Set(
    Object.entries(dictionaries)
      .filter(([code]) => code !== locale)
      .flatMap(([, messages]) => collect(messages)),
  );
  // Textes sans valeur à insérer et assez longs pour ne pas être un mot isolé commun.
  return collect(dictionaries[locale]).filter(
    (text) => !others.has(text) && !text.includes("{") && text.length >= 8,
  );
}
