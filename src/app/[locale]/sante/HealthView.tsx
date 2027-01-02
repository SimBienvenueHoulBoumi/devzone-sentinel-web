"use client";

import { useEffect, useState } from "react";
import { AccessDenied, Loading } from "@/components/common";
import {
  ProblemsPanel,
  RepairHistoryPanel,
  RepairModePanel,
} from "@/components/health";
import {
  AttentionList,
  attentionItems,
  NothingToHandle,
  ServiceCriticality,
  StaleAlert,
  SupervisionHeader,
} from "@/components/supervision";
import { Alert, Panel, StatusBadge, type StatusLevel } from "@/components/ui";
import {
  useApps,
  useClusterScope,
  useEventStream,
  useHistory,
  useRepairs,
} from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type { StreamStatus } from "@/models";

const LINK: Record<StreamStatus, { level: StatusLevel; labelKey: MessageKey }> =
  {
    connected: { level: "ok", labelKey: "events.live" },
    connecting: { level: "unknown", labelKey: "events.connecting" },
    disconnected: { level: "warning", labelKey: "events.disconnected" },
  };

// Santé du cluster montré. Pour un autre cluster que celui de la console, ce qui va mal, sans réparation : elles
// appartiennent à son agent et à l'accord de son propriétaire.
export function HealthView() {
  return useClusterScope().id ? <RemoteHealth /> : <OwnHealth />;
}

function RemoteHealth() {
  const { t } = useI18n();
  const { name } = useClusterScope();
  const apps = useApps();
  const stream = useEventStream();
  if (apps.forbidden || stream.forbidden) {
    return <AccessDenied />;
  }
  const items = attentionItems(apps.data ?? [], stream.events);
  const link = LINK[stream.status];
  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title={t("nav.health")}
        updatedAt={apps.updatedAt}
        onRefresh={apps.refresh}
      />
      <StatusBadge level={link.level} label={t(link.labelKey)} />
      <Alert level="info" title={t("health.remoteTitle", { name })}>
        {t("health.remoteText")}
      </Alert>
      {apps.error && apps.updatedAt ? (
        <StaleAlert updatedAt={apps.updatedAt} />
      ) : null}
      <Panel bare title={t("home.toHandle")}>
        {items.length > 0 ? (
          <AttentionList items={items} />
        ) : apps.data ? (
          <NothingToHandle />
        ) : apps.error ? (
          <Alert level="critical" title={t("supervision.unavailable")}>
            {t("supervision.unavailableText")}
          </Alert>
        ) : (
          <Loading label={t("supervision.loadingNow")} />
        )}
      </Panel>
    </section>
  );
}

// Conteneur client de la page Santé. La page ne répare rien elle-même : les réparations tournent dans le cluster et
// continuent quand elle est fermée.
function OwnHealth() {
  const { t } = useI18n();
  const stream = useEventStream();
  const repairs = useRepairs();
  const history = useHistory();
  const [failure, setFailure] = useState<MessageKey | null>(null);

  // Un événement du flux annonce un changement : relecture immédiate, sans attendre la prochaine période.
  // Pourquoi la liste et non un numéro d'événement : les numéros peuvent repartir de zéro quand la console redémarre.
  const { events } = stream;
  const refreshRepairs = repairs.refresh;
  const refreshHistory = history.refresh;
  useEffect(() => {
    if (events.length > 0) {
      refreshRepairs();
      refreshHistory();
    }
  }, [events, refreshRepairs, refreshHistory]);

  if (stream.forbidden || repairs.forbidden || history.forbidden) {
    return <AccessDenied />;
  }

  const run = async (write: Promise<MessageKey | null>) => {
    setFailure(null);
    setFailure(await write);
    refreshHistory();
  };
  const { status } = repairs;
  const link = LINK[stream.status];

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title={t("nav.health")}
        updatedAt={repairs.updatedAt}
        onRefresh={() => Promise.all([refreshRepairs(), refreshHistory()])}
      />
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-muted text-sm">{t("health.subtitle")}</p>
        <StatusBadge level={link.level} label={t(link.labelKey)} />
      </div>
      {repairs.failed && repairs.updatedAt ? (
        <StaleAlert updatedAt={repairs.updatedAt} />
      ) : null}
      {failure ? (
        <Alert
          level="critical"
          title={t("health.errors.title")}
          onDismiss={() => setFailure(null)}
        >
          {t(failure)}
        </Alert>
      ) : null}
      {status ? (
        <>
          {status.generalFailure ? (
            <Alert level="critical" title={t("health.general.title")}>
              {t(
                status.generalFailure.reason === "node_not_ready"
                  ? "health.general.node"
                  : "health.general.many",
                { detail: status.generalFailure.detail },
              )}
            </Alert>
          ) : null}
          {!status.agentConnected ? (
            <Alert level="warning" title={t("health.agentOffline")}>
              {t("health.agentOfflineText")}
            </Alert>
          ) : null}
          <RepairModePanel
            mode={status.mode}
            busy={repairs.busy}
            onChange={(mode) => run(repairs.setMode(mode))}
          />
          <ProblemsPanel
            problems={status.problems}
            mode={status.mode}
            now={new Date()}
            busy={repairs.busy}
            onApply={(id) => run(repairs.apply(id))}
          />
        </>
      ) : repairs.unsupported ? (
        <Alert level="info" title={t("health.unsupported")}>
          {t("health.unsupportedText")}
        </Alert>
      ) : repairs.failed ? (
        <Alert level="critical" title={t("health.unreadable")}>
          {t("supervision.unavailableText")}
        </Alert>
      ) : (
        <Loading label={t("health.loading")} />
      )}
      <ServiceCriticality events={events} />
      <RepairHistoryPanel
        entries={history.data}
        failed={history.error !== null}
      />
    </section>
  );
}
