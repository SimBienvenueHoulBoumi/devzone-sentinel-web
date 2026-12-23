import { DEFAULT_LOCALE } from "./config";
import { createTranslator, type MessageKey } from "./translate";

// Textes attendus par les tests, lus dans le dictionnaire de la langue par défaut.
// Pourquoi : un test vérifie le comportement, pas une langue ; changer un texte ou la langue par défaut ne le casse pas.
export const { t, tp } = createTranslator(DEFAULT_LOCALE);

// Motif d'un texte du dictionnaire dont les valeurs « {nom} » sont quelconques (ex. une heure, un nom).
export function textPattern(key: MessageKey): RegExp {
  const escaped = t(key).replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  return new RegExp(escaped.replace(/\\?\{\w+\\?\}|\{\w+\}/g, ".+"));
}
