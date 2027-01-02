"use client";

import { useSyncExternalStore } from "react";
import {
  CHOSEN_CLUSTER_KEY,
  parseChosenCluster,
} from "@/services/chosen-cluster";

// Durée du choix dans ce navigateur : un an, prolongé à chaque nouveau choix.
const MAX_AGE_SECONDS = 365 * 24 * 3600;

const listeners = new Set<() => void>();

function read(): string {
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${CHOSEN_CLUSTER_KEY}=`));
  return parseChosenCluster(entry?.slice(CHOSEN_CLUSTER_KEY.length + 1));
}

// Choisit le cluster géré par la console, tout de suite et pour les visites suivantes ; vide, celui de la console.
// Pourquoi un cookie et non le stockage du navigateur : le serveur prépare la première page du bon cluster.
export function chooseCluster(id: string): void {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${CHOSEN_CLUSTER_KEY}=${id}; path=/; samesite=lax; max-age=${id ? MAX_AGE_SECONDS : 0}${secure}`;
  listeners.forEach((notify) => notify());
}

// Un autre onglet a pu changer le choix : relu quand celui-ci redevient visible, avant toute action.
function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  document.addEventListener("visibilitychange", onChange);
  window.addEventListener("focus", onChange);
  return () => {
    listeners.delete(onChange);
    document.removeEventListener("visibilitychange", onChange);
    window.removeEventListener("focus", onChange);
  };
}

// Identifiant du cluster choisi ; vide sans choix. « initial » est la valeur lue par le serveur pour le premier rendu.
export function useChosenClusterId(initial = ""): string {
  return useSyncExternalStore(subscribe, read, () => initial);
}
