import type { Metadata } from "next";
import { resolveLocale } from "./config";
import {
  createTranslator,
  type MessageKey,
  type Translator,
} from "./translate";

// Paramètres de route communs à toutes les pages : la langue posée par le proxy.
export type LocaleParams = Promise<{ locale: string }>;

// Traducteur d'une page serveur, d'après la langue de sa route.
export async function translatorFor(params: LocaleParams): Promise<Translator> {
  return createTranslator(resolveLocale((await params).locale));
}

// generateMetadata d'une page dont le titre est une clé des dictionnaires.
export function titleMetadata(key: MessageKey) {
  return async function generateMetadata({
    params,
  }: {
    params: LocaleParams;
  }): Promise<Metadata> {
    return { title: (await translatorFor(params)).t(key) };
  };
}
