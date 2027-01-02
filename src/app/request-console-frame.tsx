import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import {
  ClusterGate,
  GATE_CONNECT,
  GATE_SERVICES,
  type GateStep,
} from "@/app/cluster-gate";
import { ConsoleFrame } from "@/app/console-frame";
import type { PlatformStatus } from "@/models";
import { getAccess, type Access } from "@/services/access.service";
import { readChosenCluster } from "@/services/chosen-cluster.server";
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
      "Cannot read the rights, reduced navigation:",
      error instanceof Error ? error.message : "unknown error",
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
      "Cannot read the platform state:",
      error instanceof Error ? error.message : "unknown error",
    );
    return UNKNOWN_PLATFORM_STATUS;
  }
}

// Lit si un cluster est connecté et son socle installé (GET /api/setup). Toute erreur ferme la console (repli sûr).
// Pourquoi fermée en cas d'échec : une console ouverte sans cluster donnerait accès à des pages vides ou en erreur.
// Pourquoi unstable_rethrow : les erreurs internes de Next remontent au lieu d'être avalées.
// baseReady absent (API antérieure) vaut vrai : la console reste ouvrable pendant une mise à jour décalée.
async function loadSetup(): Promise<{ connected: boolean; ready: boolean }> {
  try {
    const status = await getSetupStatus(await createServerApiClient());
    return {
      connected: status.clusterConnected,
      ready: status.baseReady !== false,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      "Cannot read the cluster state, console closed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return { connected: false, ready: false };
  }
}

// Étape de l'onboarding : connexion du cluster, puis choix des services une fois connecté.
function gateStep(connected: boolean): GateStep {
  return connected ? GATE_SERVICES : GATE_CONNECT;
}

// Coque lue à la requête : droits, état global et garde du cluster sont lus en parallèle.
// Pourquoi la garde ici et non dans la page : sans cluster, aucune page n'est rendue, donc aucune donnée n'est lue.
// Pourquoi children absent de la branche bloquée : la page n'est jamais exécutée tant que la console est fermée.
export async function RequestConsoleFrame({
  children,
}: {
  children: ReactNode;
}) {
  const [access, platformStatus, setup, chosenId] = await Promise.all([
    loadAccess(),
    loadPlatformStatus(),
    loadSetup(),
    readChosenCluster(),
  ]);
  if (!setup.connected || !setup.ready) {
    return (
      <ClusterGate
        canRegister={access.canSupervise}
        step={gateStep(setup.connected)}
      />
    );
  }
  return (
    <ConsoleFrame
      access={access}
      platformStatus={platformStatus}
      chosenId={access.canSupervise ? chosenId : ""}
    >
      {children}
    </ConsoleFrame>
  );
}
