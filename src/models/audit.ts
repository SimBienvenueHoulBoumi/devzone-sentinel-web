import type { MessageKey } from "@/i18n";

// Audit contract returned by devzone-sentinel (GET /api/clusters/{id}/audit).
export type AuditCheckId =
  | "image-without-tag"
  | "container-root"
  | "missing-resource-limits"
  | "ingress-without-tls";

// One issue reported by the platform for a check.
export interface AuditFinding {
  namespace: string;
  kind: string;
  name: string;
  container?: string;
  message: string;
}

// Result of one check; OK is true when there are no findings.
export interface AuditCheck {
  id: AuditCheckId;
  ok: boolean;
  findings: AuditFinding[];
}

// Latest audit report for a cluster, with the RFC 3339 date kept as received.
export interface AuditReport {
  clusterId: string;
  generatedAt: string;
  checks: AuditCheck[];
}

// Report with its generation date converted to Date (produced by audit.service).
export interface ClusterAudit extends Omit<AuditReport, "generatedAt"> {
  generatedAt: Date;
}

// Response 202 of POST /api/clusters/{id}/audit.
export interface AuditRequestResponse {
  instructionId: string;
  expiresAt: string;
}

// Audit request with its expiration date converted to Date (produced by audit.service).
export interface AuditRequest extends Omit<AuditRequestResponse, "expiresAt"> {
  expiresAt: Date;
}

// Display state of the cluster audit loaded for the open detail drawer.
export type ClusterAuditState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "empty" }
  | { status: "ready"; report: ClusterAudit }
  | { status: "error"; message: MessageKey };
