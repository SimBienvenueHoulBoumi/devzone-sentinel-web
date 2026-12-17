import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { ClusterGate } from "@/app/cluster-gate";
import { ConsoleFrame } from "@/app/console-frame";
import type { PlatformStatus } from "@/models";
import { getAccess, type Access } from "@/services/access.service";
import {
  getPlatformStatus,
  UNKNOWN_PLATFORM_STATUS,
} from "@/services/platform-status.service";
import { getSetupStatus } from "@/services/setup.service";
import { createServerApiClient } from "@/services/http/server";

// Droits sans aucun privilège : repli utilisé quand l'API des droits est indisponible.
const NO_ACCESS: Access = { canPortal: false, canSupervise: false };

// Lit les droits sans jamais faire planter la mise en page.
// Pourquoi unstable_rethrow : headers() lève une erreur interne de Next pendant le rendu, à ne pas avaler.
async function loadAccess(): Promise<Access> {
  try {
    return await getAccess();
  } catch (error) {
    unstable_rethrow(error);
    // Journalise sans détail sensible : seul le message d'erreur est écrit, jamais les en-têtes.
    console.error(
      "Lecture des droits impossible, navigation réduite :",
      error instanceof Error ? error.message : "erreur inconnue",
    );
    return NO_ACCESS;
  }
}

// Lit l'état global de la plateforme ; en cas d'échec inattendu, la pastille reste masquée.
// Pourquoi unstable_rethrow : même garde-fou que pour les droits, les erreurs internes de Next remontent.
async function loadPlatformStatus(): Promise<PlatformStatus> {
  try {
    return await getPlatformStatus();
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      "Lecture de l'état de la plateforme impossible :",
      error instanceof Error ? error.message : "erreur inconnue",
    );
    return UNKNOWN_PLATFORM_STATUS;
  }
}

// Lit si un cluster est connecté (GET /api/setup). Toute erreur ferme la console (repli sûr).
// Pourquoi fermée en cas d'échec : une console ouverte sans cluster donnerait accès à des pages vides ou en erreur.
// Pourquoi unstable_rethrow : les erreurs internes de Next remontent au lieu d'être avalées.
async function loadClusterConnected(): Promise<boolean> {
  try {
    const status = await getSetupStatus(await createServerApiClient());
    return status.clusterConnected;
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      "Lecture de l'état du cluster impossible, console fermée :",
      error instanceof Error ? error.message : "erreur inconnue",
    );
    return false;
  }
}

// Coque lue à la requête : droits, état global et garde du cluster sont lus en parallèle.
// Pourquoi la garde ici et non dans la page : sans cluster, aucune page n'est rendue, donc aucune donnée n'est lue.
// Pourquoi children absent de la branche bloquée : la page n'est jamais exécutée tant que la console est fermée.
export async function RequestConsoleFrame({
  children,
}: {
  children: ReactNode;
}) {
  const [access, platformStatus, clusterConnected] = await Promise.all([
    loadAccess(),
    loadPlatformStatus(),
    loadClusterConnected(),
  ]);
  if (!clusterConnected) {
    return <ClusterGate canRegister={access.canSupervise} />;
  }
  return (
    <ConsoleFrame access={access} platformStatus={platformStatus}>
      {children}
    </ConsoleFrame>
  );
}
