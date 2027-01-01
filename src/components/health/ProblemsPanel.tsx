"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { formatExactDate, formatRelativeTime } from "@/components/supervision";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Panel,
  StatusBadge,
  Table,
  type TableColumn,
} from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { RepairMode, RepairProblem } from "@/models/repairs";
import {
  actionEffect,
  actionLabel,
  canApply,
  causeLabel,
  problemProgress,
  targetName,
} from "./repair-format";

export interface ProblemsPanelProps {
  problems: RepairProblem[];
  mode: RepairMode;
  now: Date;
  busy: boolean;
  onApply: (id: string) => Promise<unknown>;
}

// Incidents en cours : cible, cause, action et avancement ; un bouton quand l'accord d'un administrateur est possible.
export function ProblemsPanel({
  problems,
  mode,
  now,
  busy,
  onApply,
}: ProblemsPanelProps) {
  const { t, locale } = useI18n();
  const [chosen, setChosen] = useState<string | null>(null);
  // Pourquoi relire dans la liste : un incident terminé pendant la confirmation la ferme de lui-même.
  const confirming = problems.find(
    (problem) => problem.id === chosen && canApply(problem, mode),
  );

  const columns: TableColumn<RepairProblem>[] = [
    {
      key: "target",
      header: t("health.problems.target"),
      cell: (problem) => (
        <span className="font-medium">{targetName(problem)}</span>
      ),
    },
    {
      key: "cause",
      header: t("health.problems.cause"),
      cell: (problem) => (
        <>
          {t(causeLabel(problem.cause))}
          <span className="text-muted block text-xs">{problem.reason}</span>
        </>
      ),
    },
    {
      key: "since",
      header: t("health.problems.since"),
      cell: (problem) => {
        const date = new Date(problem.startedAt);
        return (
          <time
            dateTime={problem.startedAt}
            title={formatExactDate(date, locale)}
          >
            {formatRelativeTime(date, now, locale)}
          </time>
        );
      },
    },
    {
      key: "action",
      header: t("health.problems.action"),
      cell: (problem) =>
        problem.action
          ? t(actionLabel(problem.action))
          : t("health.problems.noAction"),
    },
    {
      key: "progress",
      header: t("health.problems.progress"),
      cell: (problem) => {
        const progress = problemProgress(problem, mode);
        const detail = progress.detailKey
          ? t(progress.detailKey)
          : problem.attempt?.reason;
        return (
          <>
            <StatusBadge level={progress.level} label={t(progress.labelKey)} />
            {detail ? (
              <span className="text-muted mt-1 block text-xs">{detail}</span>
            ) : null}
          </>
        );
      },
    },
    {
      key: "apply",
      header: t("health.problems.decision"),
      cell: (problem) =>
        canApply(problem, mode) ? (
          <Button
            size="sm"
            disabled={busy}
            loading={busy && chosen === problem.id}
            aria-label={t("health.problems.applyTo", {
              action: t(actionLabel(problem.action!)),
              target: targetName(problem),
            })}
            onClick={() => setChosen(problem.id)}
          >
            {t("health.problems.apply")}
          </Button>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ];

  return (
    <Panel title={t("health.problems.title")}>
      {problems.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t("health.problems.none")}
          description={t("health.problems.noneText")}
        />
      ) : (
        <Table
          caption={t("health.problems.title")}
          columns={columns}
          rows={problems}
          getRowKey={(problem) => problem.id}
        />
      )}
      <ConfirmDialog
        open={confirming !== undefined}
        title={
          confirming
            ? t("health.problems.applyTo", {
                action: t(actionLabel(confirming.action!)),
                target: targetName(confirming),
              })
            : ""
        }
        description={confirming ? t(actionEffect(confirming.action!)) : ""}
        confirmLabel={t("health.problems.apply")}
        loading={busy}
        onConfirm={() => {
          if (confirming) {
            void onApply(confirming.id).finally(() => setChosen(null));
          }
        }}
        onCancel={() => setChosen(null)}
      />
    </Panel>
  );
}
