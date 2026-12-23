"use client";

import type { MetricUnit } from "@/models";
import { Table, type TableColumn } from "@/components/ui";
import { StatusBadge } from "@/components/ui";
import { Panel } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { formatMetricValue } from "./metrics-format";
import type { ResourceRow as ResourceRowType } from "./resource-rows";

// Panneau « Valeurs actuelles » : un vrai tableau, distinct des graphiques.
// Une ligne par nœud, avec la pastille de couleur de sa courbe pour faire le lien.
// Les valeurs sont formatées avec les utilitaires existants et alignées à droite.
// Une valeur CPU au-dessus du seuil de saturation reçoit le badge « Attention ».
export function ResourceValues({
  rows,
  cpuUnit,
  memoryUnit,
}: {
  rows: ResourceRowType[];
  cpuUnit: MetricUnit;
  memoryUnit: MetricUnit;
}) {
  const { t, locale } = useI18n();
  const columns: TableColumn<ResourceRowType>[] = [
    {
      key: "element",
      header: t("resources.values.element"),
      cell: (row) => (
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`h-3 w-3 rounded-full ${row.colorClass}`}
          />
          {row.name}
        </span>
      ),
    },
    {
      key: "cpuLast",
      header: t("resources.values.cpuLast"),
      cell: (row) => (
        <span className="inline-flex items-center gap-2 tabular-nums">
          {row.cpu.last === null
            ? "—"
            : formatMetricValue(row.cpu.last, cpuUnit, locale)}
          {row.cpuSaturated ? <StatusBadge level="warning" compact /> : null}
        </span>
      ),
      sortValue: (row) => row.cpu.last ?? -1,
      align: "right",
    },
    {
      key: "cpuRange",
      header: t("resources.values.cpuRange"),
      cell: (row) => (
        <span className="tabular-nums">
          {row.cpu.min === null || row.cpu.max === null ? (
            "—"
          ) : (
            <>
              {formatMetricValue(row.cpu.min, cpuUnit, locale)}
              {" – "}
              {formatMetricValue(row.cpu.max, cpuUnit, locale)}
            </>
          )}
        </span>
      ),
      align: "right",
    },
    {
      key: "memLast",
      header: t("resources.values.memLast"),
      cell: (row) => (
        <span className="tabular-nums">
          {row.memory.last === null
            ? "—"
            : formatMetricValue(row.memory.last, memoryUnit, locale)}
        </span>
      ),
      sortValue: (row) => row.memory.last ?? -1,
      align: "right",
    },
    {
      key: "memRange",
      header: t("resources.values.memRange"),
      cell: (row) => (
        <span className="tabular-nums">
          {row.memory.min === null || row.memory.max === null ? (
            "—"
          ) : (
            <>
              {formatMetricValue(row.memory.min, memoryUnit, locale)}
              {" – "}
              {formatMetricValue(row.memory.max, memoryUnit, locale)}
            </>
          )}
        </span>
      ),
      align: "right",
    },
  ];

  return (
    <Panel title={t("resources.values.title")}>
      <Table
        caption={t("resources.values.caption")}
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.name}
      />
    </Panel>
  );
}
