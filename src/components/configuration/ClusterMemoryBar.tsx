"use client";

import { Button } from "@/components/ui";
import { TONE_META } from "@/components/ui/tones";
import { useI18n } from "@/i18n/provider";
import type { ClusterMemory } from "@/models";
import { formatMemory } from "./base-plan";

// Props de la ligne de mémoire : mesure et gestion du cluster, et ouverture du réglage.
export interface ClusterMemoryBarProps {
  memory: ClusterMemory;
  disabled: boolean;
  loading: boolean;
  onManage: () => void;
}

// Mémoire de la plateforme en une ligne : utilisée, limite (trait), et ce que l'agent fait de lui-même.
// Pourquoi les styles en ligne : ces longueurs sont des données, Tailwind ne peut pas les générer à l'exécution.
export function ClusterMemoryBar({
  memory: { automatic, limit, used, total },
  disabled,
  loading,
  onManage,
}: ClusterMemoryBarProps) {
  const { t, tag } = useI18n();
  const percent =
    used !== undefined && total
      ? Math.min(Math.round((used / total) * 100), 100)
      : null;
  const over = percent !== null && percent >= limit;
  const value =
    used !== undefined && total
      ? t("memory.cluster", {
          used: formatMemory(used, tag, t),
          total: formatMemory(total, tag, t),
        })
      : t("memory.unmeasured");
  return (
    <section
      aria-label={t("memory.clusterTitle")}
      className="bg-paper flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 text-sm"
    >
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-2">
        <p>
          <span className="font-semibold">{t("memory.clusterTitle")}</span>{" "}
          <span className="tabular-nums">{value}</span>
        </p>
        {percent === null ? null : (
          <div
            role="meter"
            aria-label={t("memory.clusterTitle")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={value}
            className="bg-line relative h-2 w-full"
          >
            <div
              className={`h-full ${TONE_META[over ? "warning" : "ok"].barClass}`}
              style={{ width: `${percent}%` }}
            />
            {automatic ? (
              <div
                className="bg-graphite absolute -top-1 h-4 w-0.5"
                style={{ left: `${limit}%` }}
              />
            ) : null}
          </div>
        )}
        <p className="text-muted">
          {t(
            !automatic
              ? "memory.policyOff"
              : over
                ? "memory.policyOver"
                : "memory.policyOn",
            { limit },
          )}
        </p>
      </div>
      <Button
        size="sm"
        variant="secondary"
        disabled={disabled}
        loading={loading}
        aria-label={t("memory.policyLabel")}
        onClick={onManage}
      >
        {t("memory.manage")}
      </Button>
    </section>
  );
}
