"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  visiblePath,
  type Locale,
} from "./config";
import { createTranslator, type Translator } from "./translate";

const I18nContext = createContext<Translator | null>(null);

// Fournit la langue de la page à tous les composants clients.
export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <I18nContext.Provider value={createTranslator(locale)}>
      {children}
    </I18nContext.Provider>
  );
}

// Traducteur de la page. Sans fournisseur (tests unitaires d'un composant isolé), la langue par défaut.
export function useI18n(): Translator {
  return useContext(I18nContext) ?? createTranslator(DEFAULT_LOCALE);
}

// Enregistre la langue choisie puis recharge la page, rendue alors entièrement dans cette langue.
// Pourquoi recharger : la langue porte la mise en page racine (attribut lang, textes serveur), un rafraîchissement partiel ne suffit pas.
export function changeLocale(locale: Locale): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  window.location.reload();
}

// Chemin de la page tel que l'utilisateur le voit, identique au serveur et au client.
export function useVisiblePathname(): string {
  return visiblePath(usePathname());
}
