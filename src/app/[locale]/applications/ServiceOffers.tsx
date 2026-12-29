"use client";

import { useState } from "react";
import Link from "next/link";
import { Loading } from "@/components/common";
import {
  anyBaseRunning,
  AvailableServices,
  currentOptions,
} from "@/components/configuration";
import { PANEL_LINK_CLASS } from "@/components/supervision";
import { Alert, Panel } from "@/components/ui";
import { useClusterBootstrap, usePolling } from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { BootstrapRefusal, Cluster } from "@/models";
import { getClusters } from "@/services/clusters.service";

// Même cadence que la Configuration : lente au repos, rapide pendant une installation.
const REFRESH_INTERVAL_MS = 10_000;
const RUNNING_REFRESH_INTERVAL_MS = 3_000;

const REFUSALS: Record<BootstrapRefusal, MessageKey> = {
  not_allowed: "base.refusals.not_allowed",
  invalid_modules: "base.refusals.invalid_modules",
  busy: "base.refusals.busy",
};

function loadClusters() {
  return getClusters();
}

// Ce qui empêche d'installer d'ici, dit à l'utilisateur ; null si le cluster est prêt.
function obstacle(connected: Cluster[]): MessageKey | null {
  if (connected.length === 0) {
    return "offers.offline";
  }
  if (connected.length > 1) {
    return "offers.several";
  }
  const [{ base, profile }] = connected;
  return base?.allowed && profile ? null : "offers.consent";
}

// Services à installer depuis la page Applications, sans passer par les réglages du cluster.
// Pourquoi rien en cas d'erreur de lecture : la liste des applications reste le sujet de la page.
export function ServiceOffers() {
  const { t } = useI18n();
  const [installing, setInstalling] = useState(false);
  const clusters = usePolling(loadClusters, {
    intervalMs: installing ? RUNNING_REFRESH_INTERVAL_MS : REFRESH_INTERVAL_MS,
  });
  const running = anyBaseRunning(clusters.data ?? undefined);
  if (running !== installing) {
    setInstalling(running);
  }
  const connected = (clusters.data ?? []).filter(
    (cluster) => Boolean(cluster.id) && cluster.status === "connected",
  );
  const blocked = obstacle(connected);
  const cluster = blocked ? undefined : connected[0];
  const controller = useClusterBootstrap(
    cluster?.id ?? null,
    0,
    clusters.refresh,
  );

  if (!clusters.data) {
    return null;
  }
  const { bootstrap: state } = controller;
  const bootstrap = state.status === "ready" ? state.bootstrap : null;
  const reason =
    blocked ??
    (bootstrap &&
    cluster?.base &&
    !currentOptions(bootstrap.request, cluster.base).domain
      ? "offers.noDomain"
      : null);
  if (reason) {
    return (
      <Panel title={t("offers.title")}>
        <div className="flex flex-col items-start gap-2 text-sm">
          <p className="text-muted">{t(reason)}</p>
          <Link href="/configuration" className={PANEL_LINK_CLASS}>
            {t("offers.configure")}
          </Link>
        </div>
      </Panel>
    );
  }
  if (!bootstrap || !cluster?.base || !cluster.profile) {
    return (
      <Panel title={t("offers.title")}>
        {state.status === "error" ? (
          <Alert level="warning" title={t("base.unavailable")}>
            {t(state.message)}
          </Alert>
        ) : (
          <Loading label={t("base.loading")} />
        )}
      </Panel>
    );
  }
  const { request } = bootstrap;
  const refused =
    request?.answered && !request.accepted && request.error
      ? REFUSALS[request.error]
      : null;
  const busy = controller.launching || controller.waiting;
  return (
    <AvailableServices
      base={cluster.base}
      profile={cluster.profile}
      bootstrap={bootstrap}
      busy={busy}
      error={controller.launchError ?? (busy ? null : refused)}
      onInstall={controller.launch}
    />
  );
}
