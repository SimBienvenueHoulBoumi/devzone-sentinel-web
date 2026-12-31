// Textes attendus par les tests de bout en bout, lus dans les dictionnaires de la console : aucun texte écrit en dur.
import catalog from "../mock-api/catalog.json" with { type: "json" };
import { createTranslator } from "../../src/i18n/translate";

// Langue par défaut de la console, et l'anglais pour les tests de bascule.
export const fr = createTranslator("fr");
export const en = createTranslator("en");
export const { t, tp } = fr;

// Module du catalogue de l'agent, tel que la console le nomme et le décrit en français.
export function moduleText(name: string): { title: string; about: string } {
  const entry = catalog.find((item) => item.name === name);
  if (!entry) throw new Error(`unknown module ${name}`);
  return { title: entry.title.fr, about: entry.about.fr };
}
