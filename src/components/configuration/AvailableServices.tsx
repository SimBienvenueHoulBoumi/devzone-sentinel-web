"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Panel,
  StatusBadge,
} from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type {
  BootstrapOptions,
  ClusterBase,
  ClusterBootstrap,
  ClusterProfile,
} from "@/models";
import {
  baseStage,
  formatMemory,
  MODULE_PROGRESS_VIEW,
  moduleProgress,
} from "./base-plan";
import {
  installRequest,
  serviceOffers,
  type ServiceOffer,
} from "./service-offer";

// Props du bloc : le cluster choisi par le conteneur, son catalogue et l'envoi de la demande.
export interface AvailableServicesProps {
  base: ClusterBase;
  profile: ClusterProfile;
  bootstrap: ClusterBootstrap;
  // Demande envoyée, ou réponse de l'agent attendue.
  busy: boolean;
  // Demande non envoyée, ou refusée par l'agent.
  error: MessageKey | null;
  onInstall: (modules: string[], options: BootstrapOptions) => void;
}

// Services proposés et pas installés, avec leur installation en un clic et son avancement.
export function AvailableServices({
  base,
  profile,
  bootstrap,
  busy,
  error,
  onInstall,
}: AvailableServicesProps) {
  const { t, tag } = useI18n();
  const [chosen, setChosen] = useState<ServiceOffer | null>(null);
  const running = busy || baseStage(base) === "running";
  const offers = serviceOffers(bootstrap, base, profile);
  // Un service en veille n'est pas en cours d'installation.
  const pending = base.modules.filter(
    (entry) => !["healthy", "asleep"].includes(moduleProgress(entry)),
  );

  const chosenName = chosen ? t(chosen.nameKey) : "";

  function install(offer: ServiceOffer) {
    const { modules, options } = installRequest(offer.module, bootstrap, base);
    onInstall(modules, options);
  }

  return (
    <Panel title={t("offers.title")}>
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert level="warning" title={t("base.notLaunched")}>
            {t(error)}
          </Alert>
        ) : null}
        {!running && baseStage(base) === "failed" ? (
          <Alert level="critical" title={t("base.failed")}>
            {base.error || t("base.failedText")}
          </Alert>
        ) : null}
        {running ? (
          <div role="status" className="flex flex-col gap-2 text-sm">
            <p className="font-medium">{t("offers.running")}</p>
            <p className="text-muted">{t("offers.runningText")}</p>
            {pending.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {pending.map((entry) => {
                  const view = MODULE_PROGRESS_VIEW[moduleProgress(entry)];
                  return (
                    <li key={entry.name} className="flex items-center gap-3">
                      <span>{entry.name}</span>
                      <StatusBadge level={view.level} label={t(view.key)} />
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        ) : null}
        {offers.length === 0 ? (
          <EmptyState title={t("offers.allInstalled")} />
        ) : (
          <>
            <p className="text-muted text-sm">{t("offers.intro")}</p>
            <ul
              aria-label={t("offers.names")}
              className="divide-line flex flex-col divide-y"
            >
              {offers.map((offer) => {
                return (
                  <li
                    key={offer.module}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 flex-col text-sm">
                      <span className="text-base font-medium">
                        {t(offer.nameKey)}
                      </span>
                      <span>{t(offer.aboutKey)}</span>
                      <span className="text-muted">
                        {t("offers.memory", {
                          memory: formatMemory(offer.memoryBytes, tag, t),
                        })}
                      </span>
                      {offer.added.length > 0 ? (
                        <span className="text-muted">
                          {t("offers.adds", {
                            modules: offer.added.join(", "),
                          })}
                        </span>
                      ) : null}
                      {!offer.fits ? (
                        <span className="text-critical">
                          {t("offers.doesNotFit")}
                        </span>
                      ) : null}
                    </div>
                    <Button
                      size="sm"
                      aria-label={t("offers.installLabel", {
                        service: t(offer.nameKey),
                      })}
                      disabled={running || !offer.fits}
                      onClick={() => setChosen(offer)}
                    >
                      {t("offers.install")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      <ConfirmDialog
        open={chosen !== null}
        title={t("offers.confirmTitle", { service: chosenName })}
        description={t(
          chosen?.added.length
            ? "offers.confirmTextAdds"
            : "offers.confirmText",
          {
            service: chosenName,
            memory: formatMemory(chosen?.memoryBytes ?? 0, tag, t),
            modules: chosen?.added.join(", ") ?? "",
          },
        )}
        confirmLabel={t("offers.install")}
        onCancel={() => setChosen(null)}
        onConfirm={() => {
          if (chosen) {
            install(chosen);
          }
          setChosen(null);
        }}
      />
    </Panel>
  );
}
