"use client";

import type { ReactNode } from "react";
import { useId, useState } from "react";
import { Alert, Button } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type {
  ClusterRegistration,
  ClusterRegistrationRequest,
  RegistrationPhase,
  RegistrationProgress,
} from "@/models";
import { AgentProgress } from "./AgentProgress";
import { CommandBlock } from "./CommandBlock";
import { RegistrationForm } from "./RegistrationForm";
import { SystemPicker } from "./SystemPicker";
import {
  CURRENT_CONTEXT_COMMAND,
  DEVZONECTL_INSTALL_COMMANDS,
  PLATFORM_DEVZONECTL_PATH,
  useDetectedSystem,
  type System,
} from "./system";

// Props de l'écran : droit de générer une commande, étape courante, commande, nom du cluster et actions.
export interface ClusterConnectScreenProps {
  canRegister: boolean;
  phase: RegistrationPhase;
  registration: ClusterRegistration | null;
  clusterName: string | null;
  error: MessageKey | null;
  // Avancement de l'agent et panne de lecture, pendant l'attente (#102).
  progress: RegistrationProgress;
  watchFailed: boolean;
  onSubmit: (request: ClusterRegistrationRequest) => void;
  onRenew: () => void;
  onRecheck: () => void;
  // Phrase ajoutée au succès : la garde ouvre la console, la modale de la page Configuration rafraîchit sa liste.
  connectedNote?: string;
}

// Heure locale d'une échéance, au format court (ex. « 14:32 »).
function formatTime(date: Date, tag: string): string {
  return date.toLocaleTimeString(tag, {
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
  progress,
  watchFailed,
  onSubmit,
  onRenew,
  onRecheck,
  connectedNote,
}: ClusterConnectScreenProps) {
  const { t, tag } = useI18n();
  const detected = useDetectedSystem();
  // Choix explicite de l'utilisateur ; sinon le système détecté, sinon Linux (instructions les plus générales).
  const [chosen, setChosen] = useState<System | null>(null);
  const system = chosen ?? detected ?? "linux";
  const note = connectedNote ?? t("setup.consoleOpens");
  const headingId = useId();

  if (!canRegister) {
    return (
      <section
        aria-labelledby={headingId}
        className="fade-in flex flex-col gap-4"
      >
        <h1 id={headingId} className="font-display text-3xl font-semibold">
          {t("setup.title")}
        </h1>
        <Alert level="warning" title={t("setup.configRequired")}>
          {t("setup.configRequiredText")}
        </Alert>
      </section>
    );
  }

  let content: ReactNode;
  if (phase === "connected") {
    content = (
      <Alert level="ok" title={t("setup.connected")}>
        {clusterName
          ? t("setup.connectedNamed", { name: clusterName, note })
          : note}
      </Alert>
    );
  } else if (
    registration !== null &&
    (phase === "expired" || phase === "creating")
  ) {
    content = (
      <div className="flex flex-col gap-4">
        <Alert level="warning" title={t("setup.expired")}>
          {t("setup.expiredText")}
        </Alert>
        {error ? (
          <p role="alert" className="text-critical text-sm">
            {t(error)}
          </p>
        ) : null}
        <div>
          <Button onClick={onRenew} loading={phase === "creating"}>
            {t("setup.renew")}
          </Button>
        </div>
      </div>
    );
  } else if (registration !== null && phase === "waiting") {
    content = (
      <ol className="flex flex-col gap-6">
        <li className="flex flex-col gap-3">
          <h2 className="font-semibold">{t("onboarding.step1")}</h2>
          <SystemPicker
            value={system}
            detected={detected}
            onChange={setChosen}
          />
          <p className="text-muted text-sm">
            {t(`onboarding.terminal.${system}`)}
          </p>
        </li>
        <li className="flex flex-col gap-3">
          <h2 className="font-semibold">{t("onboarding.stepInstall")}</h2>
          <p className="text-muted text-sm">
            {t("onboarding.stepInstallText")}
          </p>
          <CommandBlock command={DEVZONECTL_INSTALL_COMMANDS[system]} />
          <p className="text-muted text-sm">
            {t("setup.runHintBefore")}
            <code>{PLATFORM_DEVZONECTL_PATH}</code>
            {t("setup.runHintAfter")}
          </p>
        </li>
        <li className="flex flex-col gap-3">
          <h2 className="font-semibold">{t("onboarding.step2")}</h2>
          <p className="text-muted text-sm">{t("onboarding.step2Text")}</p>
          <CommandBlock command={CURRENT_CONTEXT_COMMAND} />
        </li>
        <li className="flex flex-col gap-3">
          <h2 className="font-semibold">{t("onboarding.step3")}</h2>
          <Alert level="warning" title={t("setup.tokenOnce")}>
            {t("setup.tokenOnceText")}
          </Alert>
          <CommandBlock command={registration.command} />
          {progress.tokenUsed ? null : (
            <p className="text-muted text-sm">
              {t("setup.expiresAt", {
                time: formatTime(registration.expiresAt, tag),
              })}
            </p>
          )}
        </li>
        <li className="flex flex-col gap-3">
          <h2 className="font-semibold">{t("onboarding.step4")}</h2>
          <AgentProgress
            progress={progress}
            watchFailed={watchFailed}
            onRecheck={onRecheck}
          />
        </li>
      </ol>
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
    <section
      aria-labelledby={headingId}
      className="fade-in flex flex-col gap-6"
    >
      <div>
        <h1 id={headingId} className="font-display text-3xl font-semibold">
          {t("setup.title")}
        </h1>
        <p className="text-muted mt-1 text-sm">{t("setup.intro")}</p>
      </div>
      {content}
    </section>
  );
}
