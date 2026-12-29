"use client";

import { useState } from "react";
import { AccessDenied, Loading } from "@/components/common";
import {
  ActivityTimeline,
  StaleAlert,
  SupervisionHeader,
  filterActivity,
  mergeActivity,
  type ActivitySeverityFilter,
  type ActivityTypeFilter,
} from "@/components/supervision";
import { Alert, Pagination, Tabs, clampPage, paginate } from "@/components/ui";
import { useEventStream, useSupervision } from "@/hooks";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import { getHistory } from "@/services/history.service";

// Filtres de type proposés, dans l'ordre d'affichage.
const TYPE_FILTERS: { id: ActivityTypeFilter; labelKey: MessageKey }[] = [
  { id: "all", labelKey: "activity.typeAll" },
  { id: "event", labelKey: "activity.typeEvents" },
  { id: "repair", labelKey: "activity.typeRepairs" },
];

// Filtres de gravité proposés, du plus large au plus grave.
const SEVERITY_FILTERS: { id: ActivitySeverityFilter; labelKey: MessageKey }[] =
  [
    { id: "all", labelKey: "activity.severityAll" },
    { id: "critical", labelKey: "tone.critical" },
    { id: "warning", labelKey: "tone.warning" },
    { id: "info", labelKey: "tone.info" },
  ];

// Chargement de l'historique : défini hors du composant, il reste stable d'un rendu à l'autre.
function loadHistory() {
  return getHistory();
}

// Entrées affichées par page.
const PAGE_SIZE = 20;

// Conteneur client de l'Activité : fusionne le flux d'événements et l'historique des réparations.
// Pourquoi ici les filtres : ce sont des choix d'affichage ; les données restent dans les hooks.
export function ActivityView() {
  const { t } = useI18n();
  const stream = useEventStream();
  const history = useSupervision(loadHistory);
  const [type, setType] = useState<ActivityTypeFilter>("all");
  const [severity, setSeverity] = useState<ActivitySeverityFilter>("all");
  const [requestedPage, setPage] = useState(1);

  if (stream.forbidden || history.forbidden) {
    return <AccessDenied />;
  }

  const entries = mergeActivity(stream.events, history.data ?? []);
  const visible = filterActivity(entries, { type, severity });
  const filtered = type !== "all" || severity !== "all";
  const now = new Date();
  // Bornée au rendu : le ménage de l'historique peut supprimer la dernière page.
  const page = clampPage(requestedPage, visible.length, PAGE_SIZE);

  return (
    <section className="flex flex-col gap-6">
      <SupervisionHeader
        title={t("nav.activity")}
        updatedAt={history.updatedAt}
        onRefresh={history.refresh}
      />
      <p className="text-muted text-sm">{t("activity.subtitle")}</p>
      {history.error && history.updatedAt ? (
        <StaleAlert updatedAt={history.updatedAt} />
      ) : null}
      {history.error && !history.data ? (
        <Alert level="critical" title={t("appDetail.repairsUnavailable")}>
          {t("appDetail.repairsUnavailableText")}
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          label={t("activity.filterType")}
          items={TYPE_FILTERS.map((item) => ({
            id: item.id,
            label: t(item.labelKey),
          }))}
          activeId={type}
          onChange={(id) => {
            const next = TYPE_FILTERS.find((item) => item.id === id);
            if (next) {
              setType(next.id);
              setPage(1);
            }
          }}
        />
        <Tabs
          label={t("activity.filterSeverity")}
          items={SEVERITY_FILTERS.map((item) => ({
            id: item.id,
            label: t(item.labelKey),
          }))}
          activeId={severity}
          onChange={(id) => {
            const next = SEVERITY_FILTERS.find((item) => item.id === id);
            if (next) {
              setSeverity(next.id);
              setPage(1);
            }
          }}
        />
      </div>

      {!history.data && !history.error && entries.length === 0 ? (
        <Loading label={t("activity.loading")} />
      ) : (
        <ActivityTimeline
          entries={paginate(visible, page, PAGE_SIZE)}
          now={now}
          emptyTitle={
            filtered ? t("activity.noneFiltered") : t("activity.none")
          }
          emptyDescription={
            filtered ? t("activity.noneFilteredText") : t("activity.noneText")
          }
        />
      )}
      {visible.length > PAGE_SIZE ? (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={visible.length}
          onPageChange={setPage}
        />
      ) : null}
    </section>
  );
}
