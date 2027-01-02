"use client";

import { useSyncExternalStore } from "react";

// Clé de stockage : identifiant du cluster choisi dans ce navigateur. Rien n'est envoyé.
export const CHOSEN_CLUSTER_KEY = "devzone.cluster";

// Choix gardé aussi en mémoire : sans stockage disponible, il tient jusqu'à la fermeture de la page.
let remembered = "";
const listeners = new Set<() => void>();

function read(): string {
  try {
    return window.localStorage.getItem(CHOSEN_CLUSTER_KEY) ?? "";
  } catch {
    return remembered;
  }
}

// Choisit le cluster géré par la console, tout de suite et pour les visites suivantes.
export function chooseCluster(id: string): void {
  remembered = id;
  try {
    window.localStorage.setItem(CHOSEN_CLUSTER_KEY, id);
  } catch {
    // Pas de stockage disponible : le choix vaut pour cette page.
  }
  listeners.forEach((notify) => notify());
}

// Prévenu par cet onglet et par les autres : deux onglets ne doivent pas agir sur deux clusters sans le montrer.
function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Identifiant du cluster choisi ; vide sans choix, et au rendu côté serveur.
export function useChosenClusterId(): string {
  return useSyncExternalStore(subscribe, read, () => "");
}
