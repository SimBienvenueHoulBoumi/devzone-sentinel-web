"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import { Alert, Button } from "@/components/ui";
import type {
  ClusterRegistration,
  ClusterRegistrationRequest,
  RegistrationPhase,
} from "@/models";
import { CommandBlock } from "./CommandBlock";
import { RegistrationForm } from "./RegistrationForm";
import { WaitingForAgent } from "./WaitingForAgent";

// Props de l'écran : droit de générer une commande, étape courante, commande, nom du cluster et actions.
export interface ClusterConnectScreenProps {
  canRegister: boolean;
  phase: RegistrationPhase;
  registration: ClusterRegistration | null;
  clusterName: string | null;
  error: string | null;
  onSubmit: (request: ClusterRegistrationRequest) => void;
  onRenew: () => void;
  // Phrase ajoutée au succès : la garde ouvre la console, la modale de la page Configuration rafraîchit sa liste.
  connectedNote?: string;
}

// Heure locale d'une échéance, au format court (ex. « 14:32 »).
function formatTime(date: Date): string {
  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Écran bloquant « Connecter votre cluster » : affiche l'étape courante, sans aucune navigation.
// Pourquoi un seul écran : la console reste fermée tant qu'aucun cluster n'est connecté ; chaque étape remplace la précédente.
export function ClusterConnectScreen({
  canRegister,
  phase,
  registration,
  clusterName,
  error,
  onSubmit,
  onRenew,
  connectedNote = "La console s'ouvre.",
}: ClusterConnectScreenProps) {
  const headingId = useId();

  if (!canRegister) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-4">
        <h1 id={headingId} className="text-2xl font-semibold">
          Connecter votre cluster
        </h1>
        <Alert level="warning" title="Configuration requise">
          La plateforme n&apos;est connectée à aucun cluster. Un administrateur
          doit la configurer.
        </Alert>
      </section>
    );
  }

  let content: ReactNode;
  if (phase === "connected") {
    content = (
      <Alert level="ok" title="Cluster connecté">
        {clusterName
          ? `Le cluster « ${clusterName} » est connecté. ${connectedNote}`
          : connectedNote}
      </Alert>
    );
  } else if (
    registration !== null &&
    (phase === "expired" || phase === "creating")
  ) {
    content = (
      <div className="flex flex-col gap-4">
        <Alert level="warning" title="Commande expirée">
          Le jeton n&apos;a pas été utilisé à temps. Générez une nouvelle
          commande.
        </Alert>
        {error ? (
          <p role="alert" className="text-critical text-sm">
            {error}
          </p>
        ) : null}
        <div>
          <Button onClick={onRenew} loading={phase === "creating"}>
            Générer une nouvelle commande
          </Button>
        </div>
      </div>
    );
  } else if (registration !== null && phase === "waiting") {
    content = (
      <div className="flex flex-col gap-5">
        <Alert level="warning" title="Ce jeton n'est affiché qu'une fois">
          Copiez la commande avant de quitter cet écran. Elle ne sera pas
          réaffichée.
        </Alert>
        <CommandBlock command={registration.command} />
        <p className="text-muted text-sm">
          À lancer sur le poste où devzone est installé (ansible-playbook
          site.yml fournit devzonectl). Si la commande est introuvable, utilisez{" "}
          <code>~/.devzone/bin/devzonectl</code> à la place de devzonectl.
        </p>
        <p className="text-muted text-sm">
          La commande expire à {formatTime(registration.expiresAt)}.
        </p>
        <WaitingForAgent />
      </div>
    );
  } else {
    content = (
      <RegistrationForm
        submitting={phase === "creating"}
        error={error}
        onSubmit={onSubmit}
      />
    );
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-6">
      <div>
        <h1 id={headingId} className="text-2xl font-semibold">
          Connecter votre cluster
        </h1>
        <p className="text-muted mt-1 text-sm">
          La plateforme se connecte à votre cluster par un agent installé
          dessus. Aucun identifiant n&apos;est transmis à la plateforme.
        </p>
      </div>
      {content}
    </section>
  );
}
