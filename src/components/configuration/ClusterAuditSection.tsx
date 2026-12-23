"use client";

import { useId } from "react";
import { Loading } from "@/components/common";
import { Alert, Button, EmptyState, StatusBadge } from "@/components/ui";
import type { MessageKey } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import type {
  AuditCheckId,
  AuditFinding,
  ClusterAudit,
  ClusterAuditState,
  ClusterStatus,
} from "@/models";

// Check labels shown in the console; the platform reports identifiers and findings.
const CHECK_LABELS: Record<AuditCheckId, MessageKey> = {
  "image-without-tag": "audit.checks.image-without-tag",
  "container-root": "audit.checks.container-root",
  "missing-resource-limits": "audit.checks.missing-resource-limits",
  "ingress-without-tls": "audit.checks.ingress-without-tls",
};

// View props supplied by the configuration container.
export interface ClusterAuditViewProps {
  audit: ClusterAuditState;
  canLaunch: boolean;
  launching: boolean;
  waiting: boolean;
  launchError: MessageKey | null;
  onLaunch: () => void;
}

// Props of the audit section: view state plus the selected cluster's connection status.
export interface ClusterAuditSectionProps extends ClusterAuditViewProps {
  clusterStatus: ClusterStatus;
}

// Formats the report generation date in French for the drawer.
function formatGeneratedAt(date: Date, tag: string): string {
  return new Intl.DateTimeFormat(tag, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

// One finding: resource location, optional container, and the platform-provided message.
function FindingRow({ finding }: { finding: AuditFinding }) {
  const { t } = useI18n();
  const location = `${finding.kind} ${finding.namespace}/${finding.name}`;
  const container = finding.container
    ? t("audit.container", { name: finding.container })
    : "";
  return (
    <li className="border-line rounded-md border p-2 text-sm">
      <p className="font-medium break-all">{`${location}${container}`}</p>
      <p className="text-muted mt-1">{finding.message}</p>
    </li>
  );
}

// Four check results with OK/alert status and the details of each finding.
function AuditReportView({ report }: { report: ClusterAudit }) {
  const { t, tag } = useI18n();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted text-sm">
        {t("audit.generatedAt")}{" "}
        <time dateTime={report.generatedAt.toISOString()}>
          {formatGeneratedAt(report.generatedAt, tag)}
        </time>
      </p>
      <ul aria-label={t("audit.checksList")} className="flex flex-col gap-3">
        {report.checks.map((check) => {
          const key = CHECK_LABELS[check.id];
          const label = key ? t(key) : check.id;
          return (
            <li
              key={check.id}
              className="border-line bg-paper rounded-md border"
            >
              <div className="flex items-center justify-between gap-3 p-3">
                <h4 className="text-sm font-semibold">{label}</h4>
                <StatusBadge
                  level={check.ok ? "ok" : "warning"}
                  label={t(check.ok ? "audit.ok" : "audit.alert")}
                />
              </div>
              {check.findings.length > 0 ? (
                <ul
                  aria-label={t("audit.findings", { label })}
                  className="border-line flex flex-col gap-2 border-t p-3"
                >
                  {check.findings.map((finding, index) => (
                    <FindingRow
                      key={`${finding.namespace}/${finding.name}/${finding.container ?? ""}/${index}`}
                      finding={finding}
                    />
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Audit block of the cluster detail drawer: launch action, loading/error/empty states, and report checks.
export function ClusterAuditSection({
  clusterStatus,
  audit,
  canLaunch,
  launching,
  waiting,
  launchError,
  onLaunch,
}: ClusterAuditSectionProps) {
  const { t } = useI18n();
  const titleId = useId();
  const connected = clusterStatus === "connected";
  const loading = audit.status === "idle" || audit.status === "loading";
  const disabled = !connected || launching || waiting || loading || !canLaunch;

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h3 id={titleId} className="text-base font-semibold">
        {t("audit.title")}
      </h3>

      {canLaunch ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={onLaunch}
            loading={launching || waiting}
            disabled={disabled}
          >
            {t("audit.launch")}
          </Button>
        </div>
      ) : null}

      {canLaunch && !connected ? (
        <Alert
          level="warning"
          title={
            clusterStatus === "unreachable"
              ? t("audit.unreachable")
              : t("audit.notConnected")
          }
        >
          {clusterStatus === "unreachable"
            ? t("audit.unreachableText")
            : t("audit.notConnectedText")}
        </Alert>
      ) : null}

      {waiting ? (
        <p role="status" className="text-muted text-sm">
          {t("audit.waiting")}
        </p>
      ) : null}

      {launchError ? (
        <Alert level="warning" title={t("audit.notLaunched")}>
          {t(launchError)}
        </Alert>
      ) : null}

      {loading ? (
        <Loading label={t("audit.loading")} />
      ) : audit.status === "empty" ? (
        <EmptyState
          title={t("audit.none")}
          description={
            canLaunch ? t("audit.noneCanLaunch") : t("audit.noneReadOnly")
          }
        />
      ) : audit.status === "error" ? (
        <Alert level="warning" title={t("audit.unavailable")}>
          {t(audit.message)}
        </Alert>
      ) : (
        <AuditReportView report={audit.report} />
      )}
    </section>
  );
}
