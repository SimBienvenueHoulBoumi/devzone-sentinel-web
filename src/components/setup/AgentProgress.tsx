"use client";

import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { RegistrationProgress } from "@/models";

// Étapes suivies, dans l'ordre : chacune ne commence qu'une fois la précédente terminée.
const STEPS = ["tokenUsed", "agentConnected", "inventoryReceived"] as const;

// Props du suivi : avancement lu dans l'API, panne de lecture et relecture immédiate.
export interface AgentProgressProps {
  progress: RegistrationProgress;
  watchFailed: boolean;
  onRecheck: () => void;
}

// Suivi en direct de l'agent : jeton utilisé, agent connecté, premier inventaire ; chaque panne a son message et son action.
// Pourquoi une liste annoncée (role="status") : un lecteur d'écran entend chaque étape franchie sans quitter la commande.
export function AgentProgress({
  progress,
  watchFailed,
  onRecheck,
}: AgentProgressProps) {
  const { t } = useI18n();
  const currentIndex = STEPS.findIndex((step) => !progress[step]);

  return (
    <div className="flex flex-col gap-4">
      <ol
        role="status"
        aria-label={t("onboarding.progressLabel")}
        className="flex flex-col gap-2"
      >
        {STEPS.map((step, index) => {
          const done = progress[step];
          const current = index === currentIndex;
          const state = done ? "done" : current ? "current" : "todo";
          return (
            <li
              key={step}
              className={`flex items-center gap-3 text-sm ${state === "todo" ? "text-muted" : "text-graphite"}`}
            >
              {done ? (
                <CheckCircle2
                  aria-hidden="true"
                  size={18}
                  className="text-ok"
                />
              ) : current ? (
                <Loader2
                  aria-hidden="true"
                  size={18}
                  className="text-signal-strong motion-safe:animate-spin"
                />
              ) : (
                <Circle aria-hidden="true" size={18} />
              )}
              <span>{t(`onboarding.steps.${step}`)}</span>
              <span className="sr-only">
                ({t(`onboarding.state.${state}`)})
              </span>
            </li>
          );
        })}
      </ol>
      {progress.unreachable ? (
        <Alert level="warning" title={t("onboarding.unreachable")}>
          {t("onboarding.unreachableText")}
        </Alert>
      ) : null}
      {watchFailed ? (
        <Alert level="critical" title={t("onboarding.watchFailed")}>
          {t("onboarding.watchFailedText")}
        </Alert>
      ) : null}
      {progress.unreachable || watchFailed ? (
        <div>
          <Button variant="secondary" onClick={onRecheck}>
            {t("onboarding.recheck")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
