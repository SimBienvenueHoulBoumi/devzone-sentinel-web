"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ClusterConnectScreen } from "@/components/setup";
import { useRegistration } from "@/hooks";
import { OnboardingServices } from "./onboarding-services";

// Durée d'affichage du succès avant l'ouverture de la console : assez pour le lire, pas assez pour le faire attendre.
export const CONNECTED_HOLD_MS = 1_500;

// Props de la garde : seul le superadmin peut générer une commande (canSupervise, droit de supervision).
// step : « connect » sans cluster connecté, « services » quand il l'est mais que son socle n'est pas installé.
export interface ClusterGateProps {
  canRegister: boolean;
  step?: GateStep;
}

export const GATE_CONNECT = "connect";
export const GATE_SERVICES = "services";
export type GateStep = typeof GATE_CONNECT | typeof GATE_SERVICES;

// Écran bloquant de la console tant qu'aucun cluster n'est connecté : rendu seul, sans navigation ni page enfant.
// Pourquoi router.refresh à la fin : la mise en page serveur relit GET /api/setup et ouvre la console sans rechargement manuel.
// Pourquoi l'état du jeton reste ici : il disparaît quand la garde se retire, sans stockage navigateur.
// Pourquoi l'étape services après la connexion : la console ne s'ouvre qu'une fois le socle installé.
export function ClusterGate({
  canRegister,
  step = "connect",
}: ClusterGateProps) {
  const router = useRouter();
  const registration = useRegistration();
  const [servicesShown, setServicesShown] = useState(step === GATE_SERVICES);

  // Le succès de la connexion reste affiché un instant, puis l'étape des services s'ouvre.
  useEffect(() => {
    if (registration.phase !== "connected") {
      return;
    }
    const timer = setTimeout(() => setServicesShown(true), CONNECTED_HOLD_MS);
    return () => clearTimeout(timer);
  }, [registration.phase]);

  // Socle installé : le succès reste lisible, puis la mise en page serveur relit GET /api/setup et ouvre la console.
  const openConsole = useCallback(() => {
    setTimeout(() => router.refresh(), CONNECTED_HOLD_MS);
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-lagoon text-paper flex h-14 items-center px-4">
        <span className="text-lg font-semibold tracking-tight">devzone</span>
      </header>
      <main
        id="contenu"
        tabIndex={-1}
        className="mx-auto w-full max-w-2xl p-4 md:p-8"
      >
        {servicesShown ? (
          <OnboardingServices
            clusterName={registration.clusterName}
            canInstall={canRegister}
            onReady={openConsole}
          />
        ) : (
          <ClusterConnectScreen
            canRegister={canRegister}
            phase={registration.phase}
            registration={registration.registration}
            clusterName={registration.clusterName}
            error={registration.error}
            progress={registration.progress}
            watchFailed={registration.watchFailed}
            onSubmit={(request) => void registration.submit(request)}
            onRenew={() => void registration.renew()}
            onRecheck={registration.recheck}
          />
        )}
      </main>
    </div>
  );
}
