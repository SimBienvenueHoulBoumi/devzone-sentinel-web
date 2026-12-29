"use client";

import { EmptyState, Panel, StatusBadge } from "@/components/ui";
import { TONE_META } from "@/components/ui/tones";
import type { MetricSeries } from "@/models";
import { useI18n } from "@/i18n/provider";
import { buildDeclaredMemory, memoryLevel } from "./declared-memory";
import { formatMetricValue } from "./metrics-format";

// Props du panneau : séries de mémoire utilisée et déclarée, portée namespace.
export interface DeclaredMemoryProps {
  usedSeries: MetricSeries[];
  declaredSeries: MetricSeries[];
  // Recommandations du VPA (metric=memory_recommended) ; vide sans VPA.
  recommendedSeries?: MetricSeries[];
}

// Mémoire utilisée contre mémoire déclarée, par namespace : barre de l'usage à la couleur du niveau, trait de la mémoire déclarée.
// Pourquoi ce panneau : l'ordonnanceur ne connaît que la mémoire déclarée ; l'écart avec l'usage est ce qui
// provoque les OOM et les évictions quand le nœud se remplit.
// Pourquoi des textes en plus des barres : la valeur se lit sans dépendre de la longueur ni de la couleur.
export function DeclaredMemory({
  usedSeries,
  declaredSeries,
  recommendedSeries = [],
}: DeclaredMemoryProps) {
  const { t, locale } = useI18n();
  const summary = buildDeclaredMemory(
    usedSeries,
    declaredSeries,
    recommendedSeries,
  );
  const bytes = (v: number) => formatMetricValue(v, "bytes", locale);
  const width = (v: number | null) =>
    summary.max > 0 && v !== null ? `${(v / summary.max) * 100}%` : "0%";

  if (summary.rows.length === 0) {
    return (
      <Panel title={t("declaredMemory.title")}>
        <EmptyState
          title={t("declaredMemory.none")}
          description={t("declaredMemory.noneText")}
        />
      </Panel>
    );
  }

  return (
    <Panel title={t("declaredMemory.title")}>
      <div className="flex flex-col gap-4 px-5 py-4">
        <dl className="grid gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-muted text-sm">{t("declaredMemory.used")}</dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {bytes(summary.used)}
            </dd>
          </div>
          <div>
            <dt className="text-muted text-sm">
              {t("declaredMemory.declared")}
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {bytes(summary.declared)}
            </dd>
          </div>
          <div>
            <dt className="text-muted text-sm">
              {t("declaredMemory.undeclared")}
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {summary.undeclared}
            </dd>
          </div>
          <div>
            <dt className="text-muted text-sm">
              {t("declaredMemory.pressured")}
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {summary.pressured}
            </dd>
          </div>
        </dl>
        <ul
          aria-label={t("declaredMemory.caption")}
          className="flex flex-col gap-3"
        >
          {summary.rows.map((row) => (
            <li key={row.name} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
              <span className="flex items-center gap-2 truncate text-sm font-medium">
                {row.name}
                {row.pressure ? (
                  <StatusBadge
                    level="warning"
                    label={t("declaredMemory.pressure")}
                    compact
                  />
                ) : null}
              </span>
              <div className="flex flex-col gap-1">
                <div
                  aria-hidden="true"
                  className="bg-mist relative h-3 w-full rounded-full"
                >
                  <div
                    className={`h-full rounded-full ${TONE_META[memoryLevel(row)].barClass}`}
                    style={{ width: width(row.used) }}
                  />
                  {row.declared ? (
                    <div
                      className="bg-graphite absolute -top-1 h-5 w-0.5"
                      style={{ left: width(row.declared) }}
                    />
                  ) : null}
                  {row.recommended ? (
                    <div
                      className="border-graphite absolute -top-1 h-5 w-0 border-l-2 border-dashed"
                      style={{ left: width(row.recommended) }}
                    />
                  ) : null}
                </div>
                <span className="text-muted text-xs tabular-nums">
                  {row.declared
                    ? t("declaredMemory.row", {
                        used: row.used === null ? "—" : bytes(row.used),
                        declared: bytes(row.declared),
                      })
                    : t("declaredMemory.rowUndeclared", {
                        used: row.used === null ? "—" : bytes(row.used),
                      })}
                  {row.recommended
                    ? ` · ${t("declaredMemory.rowRecommended", {
                        recommended: bytes(row.recommended),
                      })}`
                    : ""}
                </span>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-muted text-xs">{t("declaredMemory.legend")}</p>
      </div>
    </Panel>
  );
}
