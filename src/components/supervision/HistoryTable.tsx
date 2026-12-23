"use client";

import { useState } from "react";
import { Table, Tabs, type TableColumn } from "@/components/ui";
import type { HistoryRecord } from "@/models";
import { useI18n } from "@/i18n/provider";
import { formatExactDate } from "./format";

// Identifiant de l'onglet « tous les résultats » ; il ne peut pas coïncider avec un résultat réel.
const ALL_RESULTS = "__all__";

// Props du tableau d'historique : les entrées déjà chargées, du plus récent au plus ancien.
export interface HistoryTableProps {
  entries: HistoryRecord[];
}

// Tableau de l'historique des réparations, filtrable par résultat.
// Pourquoi des onglets de résultat : les valeurs de résultat sont peu nombreuses, un onglet par valeur se lit d'un coup d'œil.
export function HistoryTable({ entries }: HistoryTableProps) {
  const { t, locale, tag } = useI18n();
  const [result, setResult] = useState(ALL_RESULTS);

  // Pourquoi un ensemble trié : les onglets restent dans le même ordre d'un rafraîchissement à l'autre.
  const results = Array.from(
    new Set(entries.map((entry) => entry.result)),
  ).sort((a, b) => a.localeCompare(b, tag));
  const tabs = [
    { id: ALL_RESULTS, label: t("history.all") },
    ...results.map((value) => ({ id: value, label: value })),
  ];
  const visible =
    result === ALL_RESULTS
      ? entries
      : entries.filter((entry) => entry.result === result);

  const columns: TableColumn<HistoryRecord>[] = [
    {
      key: "time",
      header: t("history.time"),
      cell: (entry) => (
        <time dateTime={entry.time.toISOString()}>
          {formatExactDate(entry.time, locale)}
        </time>
      ),
      sortValue: (entry) => entry.time.getTime(),
    },
    {
      key: "app",
      header: t("history.app"),
      cell: (entry) => `${entry.namespace}/${entry.name}`,
      sortValue: (entry) => `${entry.namespace}/${entry.name}`,
    },
    {
      key: "action",
      header: t("history.action"),
      // Pourquoi « essai » : une action simulée (dryRun) ne doit jamais se lire comme une réparation réelle.
      cell: (entry) => (
        <span>
          {entry.action}
          {entry.dryRun ? (
            <span className="text-muted ml-2 text-xs">
              {t("history.dryRun")}
            </span>
          ) : null}
        </span>
      ),
      sortValue: (entry) => entry.action,
    },
    {
      key: "reason",
      header: t("history.reason"),
      cell: (entry) => entry.reason || t("activity.noReason"),
    },
    {
      key: "result",
      header: t("history.result"),
      cell: (entry) => entry.result,
      sortValue: (entry) => entry.result,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <Tabs
        items={tabs}
        activeId={result}
        onChange={setResult}
        label={t("history.filter")}
      />
      <Table
        caption={t("history.caption")}
        columns={columns}
        rows={visible}
        getRowKey={(entry) =>
          `${entry.time.getTime()}-${entry.namespace}-${entry.name}-${entry.action}`
        }
        filterText={(entry) =>
          `${entry.namespace} ${entry.name} ${entry.action} ${entry.reason}`
        }
        emptyTitle={t("history.none")}
        emptyDescription={t("history.noneText")}
      />
    </div>
  );
}
