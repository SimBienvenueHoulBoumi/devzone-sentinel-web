"use client";

import { LinkGroup, type LinkGroupProps } from "@/components/portal";
import { rememberService } from "@/hooks";

// Groupe de services de la page Services : ouvrir un service d'ici le fait remonter dans l'Accueil.
export function ServiceGroup(props: Omit<LinkGroupProps, "onOpen">) {
  return <LinkGroup {...props} onOpen={rememberService} />;
}
