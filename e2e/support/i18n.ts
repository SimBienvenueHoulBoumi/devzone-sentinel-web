// Textes attendus par les tests de bout en bout, lus dans les dictionnaires de la console : aucun texte écrit en dur.
import { createTranslator } from "../../src/i18n/translate";

// Langue par défaut de la console, et l'anglais pour les tests de bascule.
export const fr = createTranslator("fr");
export const en = createTranslator("en");
export const { t, tp } = fr;
