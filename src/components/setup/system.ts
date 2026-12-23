import { useSyncExternalStore } from "react";

// Systèmes pour lesquels l'onboarding donne des instructions, dans l'ordre d'affichage.
export const SYSTEMS = ["macos", "linux", "windows"] as const;
export type System = (typeof SYSTEMS)[number];

// Ce que le navigateur dit de son système : userAgentData (Chromium) d'abord, puis platform et userAgent.
export interface NavigatorLike {
  userAgentData?: { platform?: string };
  platform?: string;
  userAgent?: string;
}

// Système du visiteur, ou null s'il n'est pas reconnu (mobile, navigateur inconnu).
// Pourquoi Android est écarté avant Linux : son agent utilisateur contient « Linux », mais il ne lance pas de terminal.
export function detectSystem(nav: NavigatorLike): System | null {
  const source = [nav.userAgentData?.platform, nav.platform, nav.userAgent]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (/android|iphone|ipad/.test(source)) return null;
  if (/mac/.test(source)) return "macos";
  if (/win/.test(source)) return "windows";
  if (/linux|x11|cros/.test(source)) return "linux";
  return null;
}

// Le système ne change pas pendant la visite : aucun abonnement.
const subscribe = () => () => {};

// Système détecté côté navigateur ; null pendant le rendu serveur et l'hydratation.
// Pourquoi useSyncExternalStore : la valeur serveur (null) et la valeur client diffèrent sans erreur d'hydratation.
export function useDetectedSystem(): System | null {
  return useSyncExternalStore(
    subscribe,
    () => detectSystem(navigator as NavigatorLike),
    () => null,
  );
}

// Commande qui affiche le contexte kubectl courant : celui sur lequel `devzonectl agent install` installe l'agent.
export const CURRENT_CONTEXT_COMMAND = "kubectl config current-context";
