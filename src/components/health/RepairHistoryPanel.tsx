"use client";

import { formatExactDate } from "@/components/supervision";
import { Panel, StatusBadge, Table, type TableColumn } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { HistoryRecord } from "@/models";
import { AUTOMATIC_AUTHOR } from "@/models/repairs";
import { actionLabel, historyResult, targetName } from "./repair-format";

export interface RepairHistoryPanelProps {
  // null tant que l'historique n'est pas lu.
  entries: HistoryRecord[] | null;
  failed: boolean;
}

// Dernières actions : quand, sur quoi, avec quel résultat, et qui les a lancées.
export function RepairHistoryPanel({
  entries,
  failed,
}: RepairHistoryPanelProps) {
  const { t, locale } = useI18n();
  const columns: TableColumn<HistoryRecord>[] = [
    {
      key: "time",
      header: t("history.time"),
      cell: (entry) => (
        <time dateTime={entry.time.toISOString()}>
          {formatExactDate(entry.time, locale)}
        </time>
      ),
    },
    {
      key: "target",
      header: t("health.problems.target"),
      cell: (entry) => targetName(entry),
    },
    {
      key: "action",
      header: t("health.problems.action"),
      cell: (entry) => t(actionLabel(entry.action)),
    },
    {
      key: "result",
      header: t("history.result"),
      cell: (entry) => {
        const result = historyResult(entry.dryRun ? "dry-run" : entry.result);
        return (
          <>
            <StatusBadge level={result.level} label={t(result.labelKey)} />
            {result.detail ? (
              <span className="text-muted mt-1 block text-xs">
                {result.detail}
              </span>
            ) : null}
          </>
        );
      },
    },
    {
      key: "author",
      header: t("health.history.author"),
      // Une console plus ancienne n'envoie pas l'auteur : seules les actions automatiques existaient.
      cell: (entry) =>
        (entry.author ?? AUTOMATIC_AUTHOR) === AUTOMATIC_AUTHOR
          ? t("health.history.automatic")
          : entry.author,
    },
  ];
  return (
    <Panel title={t("health.history.title")}>
      <Table
        caption={t("health.history.title")}
        columns={columns}
        rows={entries ?? []}
        loading={entries === null && !failed}
        getRowKey={(entry) =>
          `${entry.time.getTime()}-${targetName(entry)}-${entry.action}`
        }
        emptyTitle={
          entries === null
            ? t("appDetail.repairsUnavailable")
            : t("health.history.none")
        }
        emptyDescription={
          entries === null ? t("appDetail.repairsUnavailableText") : undefined
        }
      />
    </Panel>
  );
}
