"use client";

import { useId } from "react";
import { Loading } from "@/components/common";
import { Alert, Button, EmptyState, StatusBadge } from "@/components/ui";
import type {
  AuditCheckId,
  AuditFinding,
  ClusterAudit,
  ClusterAuditState,
  ClusterStatus,
} from "@/models";

// Check labels shown in the console; the platform reports identifiers and findings.
const CHECK_LABELS: Record<AuditCheckId, string> = {
  "image-without-tag": "Images sans tag",
  "container-root": "Conteneurs pouvant s’exécuter en root",
  "missing-resource-limits": "Limites de ressources absentes",
  "ingress-without-tls": "Ingress sans TLS",
};

// View props supplied by the configuration container.
export interface ClusterAuditViewProps {
  audit: ClusterAuditState;
  canLaunch: boolean;
  launching: boolean;
  waiting: boolean;
  launchError: string | null;
  onLaunch: () => void;
}

// Props of the audit section: view state plus the selected cluster's connection status.
export interface ClusterAuditSectionProps extends ClusterAuditViewProps {
  clusterStatus: ClusterStatus;
}

// Formats the report generation date in French for the drawer.
function formatGeneratedAt(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

// One finding: resource location, optional container, and the platform-provided message.
function FindingRow({ finding }: { finding: AuditFinding }) {
  const location = `${finding.kind} ${finding.namespace}/${finding.name}`;
  const container = finding.container
    ? ` · conteneur ${finding.container}`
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
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted text-sm">
        Rapport généré le{" "}
        <time dateTime={report.generatedAt.toISOString()}>
          {formatGeneratedAt(report.generatedAt)}
        </time>
      </p>
      <ul aria-label="Contrôles de l’audit" className="flex flex-col gap-3">
        {report.checks.map((check) => {
          const label = CHECK_LABELS[check.id] ?? check.id;
          return (
            <li
              key={check.id}
              className="border-line bg-paper rounded-md border"
            >
              <div className="flex items-center justify-between gap-3 p-3">
                <h4 className="text-sm font-semibold">{label}</h4>
                <StatusBadge
                  level={check.ok ? "ok" : "warning"}
                  label={check.ok ? "OK" : "Alerte"}
                />
              </div>
              {check.findings.length > 0 ? (
                <ul
                  aria-label={`Constats : ${label}`}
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
  const titleId = useId();
  const connected = clusterStatus === "connected";
  const loading = audit.status === "idle" || audit.status === "loading";
  const disabled = !connected || launching || waiting || loading || !canLaunch;

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h3 id={titleId} className="text-base font-semibold">
        Dernier audit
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
            Lancer un audit
          </Button>
        </div>
      ) : null}

      {canLaunch && !connected ? (
        <Alert
          level="warning"
          title={
            clusterStatus === "unreachable"
              ? "Cluster injoignable"
              : "Agent non connecté"
          }
        >
          {clusterStatus === "unreachable"
            ? "L’audit ne peut pas être lancé tant que l’agent n’est pas reconnecté."
            : "L’audit pourra être lancé dès que l’agent se sera connecté."}
        </Alert>
      ) : null}

      {waiting ? (
        <p role="status" className="text-muted text-sm">
          Audit demandé à l’agent. En attente de l’inventaire…
        </p>
      ) : null}

      {launchError ? (
        <Alert level="warning" title="Audit non lancé">
          {launchError}
        </Alert>
      ) : null}

      {loading ? (
        <Loading label="Chargement de l’audit" />
      ) : audit.status === "empty" ? (
        <EmptyState
          title="Aucun audit disponible"
          description={
            canLaunch
              ? "Lancez un audit pour demander à l’agent l’inventaire du cluster."
              : "Aucun rapport d’audit n’a encore été produit pour ce cluster."
          }
        />
      ) : audit.status === "error" ? (
        <Alert level="warning" title="Audit indisponible">
          {audit.message}
        </Alert>
      ) : (
        <AuditReportView report={audit.report} />
      )}
    </section>
  );
}
