import type { Locale } from "../config";
import type { Messages } from "../translate";
import { en } from "./en";
import { fr } from "./fr";

// Dictionnaires par langue. Un dictionnaire incomplet ou en trop échoue à la vérification des types.
export const dictionaries: Record<Locale, Messages> = { fr, en };
