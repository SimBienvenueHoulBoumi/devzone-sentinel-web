"use client";

import { useMemo, useSyncExternalStore } from "react";

// Clé de stockage : noms des services ouverts depuis ce navigateur, du plus récent au plus ancien. Rien n'est envoyé.
export const RECENT_SERVICES_KEY = "devzone.services.recent";

// Nombre de noms retenus : au-delà des quatre affichés, pour garder un ordre utile si un service disparaît.
const KEPT = 12;

// Lit le texte brut enregistré ; sans accès au stockage, aucun historique.
// Pourquoi le texte et non la liste : useSyncExternalStore compare par identité, une liste neuve relancerait le rendu.
function readRaw(): string {
  try {
    return window.localStorage.getItem(RECENT_SERVICES_KEY) ?? "";
  } catch {
    return "";
  }
}

// Noms enregistrés ; un contenu illisible ou étranger compte comme un historique vide.
function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((name): name is string => typeof name === "string")
      : [];
  } catch {
    return [];
  }
}

// Retient l'ouverture d'un service ; un échec de stockage ne gêne jamais l'ouverture.
export function rememberService(name: string): void {
  try {
    const others = parse(readRaw()).filter((known) => known !== name);
    window.localStorage.setItem(
      RECENT_SERVICES_KEY,
      JSON.stringify([name, ...others].slice(0, KEPT)),
    );
  } catch {
    // Pas de stockage disponible : l'ordre du portail reste en place.
  }
}

// Abonnement aux autres onglets seulement. Pourquoi : dans celui-ci, réordonner les cartes sous le pointeur au moment
// du clic ferait ouvrir la mauvaise au clic suivant ; l'ordre change à la visite suivante.
function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

// Range des services : ceux ouverts récemment d'abord, puis les autres dans l'ordre reçu.
export function useRecentFirst<T extends { name: string }>(services: T[]): T[] {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => {
    const recent = parse(raw);
    const rank = (name: string) => {
      const index = recent.indexOf(name);
      return index < 0 ? recent.length : index;
    };
    return [...services].sort((a, b) => rank(a.name) - rank(b.name));
  }, [raw, services]);
}
