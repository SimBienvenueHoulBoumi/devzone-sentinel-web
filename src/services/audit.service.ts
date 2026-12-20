import type {
  AuditReport,
  AuditRequest,
  AuditRequestResponse,
  ClusterAudit,
} from "@/models";
import { createBrowserApiClient, type ApiClient } from "@/services/http";

// Path of the audit resource for one cluster, with the identifier encoded once.
function auditPath(clusterId: string): string {
  return `/api/clusters/${encodeURIComponent(clusterId)}/audit`;
}

// Converts the RFC 3339 generation date to Date without mutating the response.
export function toClusterAudit(report: AuditReport): ClusterAudit {
  return { ...report, generatedAt: new Date(report.generatedAt) };
}

// Converts the instruction expiration to Date without mutating the response.
export function toAuditRequest(response: AuditRequestResponse): AuditRequest {
  return { ...response, expiresAt: new Date(response.expiresAt) };
}

// Reads the latest audit report for a cluster (GET /api/clusters/{id}/audit).
export async function getClusterAudit(
  clusterId: string,
  api: ApiClient = createBrowserApiClient(),
): Promise<ClusterAudit> {
  const response = await api.get<AuditReport>(auditPath(clusterId));
  return toClusterAudit(response);
}

// Asks the connected agent for a fresh inventory (POST /api/clusters/{id}/audit, superadmin).
export async function requestClusterAudit(
  clusterId: string,
  api: ApiClient = createBrowserApiClient(),
): Promise<AuditRequest> {
  const response = await api.post<AuditRequestResponse>(
    auditPath(clusterId),
    {},
  );
  return toAuditRequest(response);
}
