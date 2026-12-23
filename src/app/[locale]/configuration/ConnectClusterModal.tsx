"use client";

import { useEffect } from "react";
import { ClusterConnectScreen } from "@/components/setup";
import { Modal } from "@/components/ui";
import { useRegistration } from "@/hooks";
import { useI18n } from "@/i18n/provider";

// Durée d'affichage du succès avant la fermeture de la modale : assez pour le lire, pas assez pour le faire attendre.
export const CONNECTED_CLOSE_MS = 1_500;

// Props de la modale : fermeture, et rafraîchissement de la liste une fois le cluster connecté.
export interface ConnectClusterModalProps {
  onClose: () => void;
  onConnected: () => void;
}

// Modale « Connecter un cluster » : réutilise l'écran de l'installation (formulaire, commande, attente, succès).
// Pourquoi le hook ici : la modale n'est montée qu'à l'ouverture, donc le jeton disparaît à la fermeture, sans stockage.
export function ConnectClusterModal({
  onClose,
  onConnected,
}: ConnectClusterModalProps) {
  const { t } = useI18n();
  const registration = useRegistration();
  const { phase } = registration;

  // Pourquoi un effet : à la connexion, la liste est rafraîchie tout de suite, puis la modale se ferme après une courte pause.
  useEffect(() => {
    if (phase !== "connected") {
      return;
    }
    onConnected();
    const timer = setTimeout(onClose, CONNECTED_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [phase, onConnected, onClose]);

  return (
    <Modal open title={t("clusters.connect")} onClose={onClose}>
      <ClusterConnectScreen
        canRegister
        phase={phase}
        registration={registration.registration}
        clusterName={registration.clusterName}
        error={registration.error}
        progress={registration.progress}
        watchFailed={registration.watchFailed}
        onSubmit={(request) => void registration.submit(request)}
        onRenew={() => void registration.renew()}
        onRecheck={registration.recheck}
        connectedNote={t("configuration.tableUpdating")}
      />
    </Modal>
  );
}
