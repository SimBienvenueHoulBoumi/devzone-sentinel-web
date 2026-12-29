"use client";

import { LinkGroup, type LinkGroupProps } from "@/components/portal";
import { rememberService, renewAccess } from "@/hooks";

// Groupe de services de la page Services : ouvrir un service d'ici le fait remonter dans l'Accueil.
export function ServiceGroup(
  props: Omit<LinkGroupProps, "onOpen" | "onRenew">,
) {
  return (
    <LinkGroup {...props} onOpen={rememberService} onRenew={renewAccess} />
  );
}
