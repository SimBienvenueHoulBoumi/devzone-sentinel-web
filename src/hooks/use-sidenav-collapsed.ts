"use client";

import { useCallback, useSyncExternalStore } from "react";

// Clé de stockage : l'état replié de la navigation est retenu d'une visite à l'autre dans ce navigateur.
export const SIDENAV_STORAGE_KEY = "devzone.sidenav.collapsed";

// Événement interne signalant un changement dans cet onglet (le sujet « storage » ne se déclenche que dans les autres).
const CHANGE_EVENT = "devzone:sidenav-changed";

// Lit la préférence enregistrée ; sans accès au stockage (navigation privée, politique), on reste déplié.
// Pourquoi try/catch : localStorage peut lever une exception selon le navigateur, sans que ce soit une erreur de l'app.
function readStoredCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDENAV_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

// Écrit la préférence ; un échec de stockage ne doit jamais bloquer la navigation.
function writeStoredCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDENAV_STORAGE_KEY, collapsed ? "1" : "0");
  } catch {
    // Pas de stockage disponible : la préférence vaut seulement pour cette page.
  }
}

// Abonnement aux changements : autres onglets (storage) et cet onglet (événement interne).
// Pourquoi un abonnement : la valeur reste à jour sans effet qui recopie le stockage dans un état.
function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

// État replié de la navigation latérale, mémorisé dans le navigateur.
// Pourquoi useSyncExternalStore : le rendu serveur et la première hydratation utilisent « déplié », puis React
// aligne sur le stockage sans incohérence d'hydratation et sans écrire l'état dans un effet.
export function useSidenavCollapsed(): [boolean, () => void] {
  const collapsed = useSyncExternalStore(
    subscribe,
    readStoredCollapsed,
    () => false,
  );

  // Pourquoi lire le stockage au clic : la bascule se fonde sur la valeur réelle, pas sur un état potentiellement périmé.
  const toggle = useCallback(() => {
    writeStoredCollapsed(!readStoredCollapsed());
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [collapsed, toggle];
}
