"use client";

import { createContext, useContext, type ReactNode } from "react";

// Cluster distant montré par les pages de supervision ; id vide : celui de la console.
export interface ClusterScope {
  id: string;
  name: string;
}

const Scope = createContext<ClusterScope>({ id: "", name: "" });

// Donne aux pages le cluster à lire. Pourquoi un contexte : chaque lecture (applications, mesures, événements) suit le
// même choix, sans que chaque page ait à le transmettre et puisse l'oublier.
export function ClusterScopeProvider({
  id,
  name,
  children,
}: ClusterScope & { children: ReactNode }) {
  return <Scope value={{ id, name }}>{children}</Scope>;
}

export function useClusterScope(): ClusterScope {
  return useContext(Scope);
}
