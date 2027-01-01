import type {
  AuditRequest,
  BootstrapOptions,
  ClusterBootstrap,
  MemoryPolicy,
  ServiceSettings,
  VersionTarget,
} from "@/models";
import { createBrowserApiClient, type ApiClient } from "@/services/http";
import { toAuditRequest } from "./audit.service";

// Path of the bootstrap resource for one cluster, with the identifier encoded once.
function bootstrapPath(clusterId: string): string {
  return `/api/clusters/${encodeURIComponent(clusterId)}/bootstrap`;
}

// Reads the module catalog and the latest bootstrap request (GET /api/clusters/{id}/bootstrap).
export async function getClusterBootstrap(
  clusterId: string,
  api: ApiClient = createBrowserApiClient(),
): Promise<ClusterBootstrap> {
  return api.get<ClusterBootstrap>(bootstrapPath(clusterId));
}

// Asks the connected agent to install Argo CD and the chosen modules (POST, superadmin), with the domain and
// certificate issuer when chosen. The answer has the same shape as an audit request.
export async function requestClusterBootstrap(
  clusterId: string,
  modules: string[],
  options: BootstrapOptions = {},
  api: ApiClient = createBrowserApiClient(),
): Promise<AuditRequest> {
  const body: { modules: string[] } & BootstrapOptions = { modules };
  if (options.domain) {
    body.domain = options.domain;
  }
  if (options.issuer) {
    body.issuer = options.issuer;
  }
  return toAuditRequest(
    await api.post<{ instructionId: string; expiresAt: string }>(
      bootstrapPath(clusterId),
      body,
    ),
  );
}

// Asks the connected agent to remove one base module (DELETE, superadmin). Its data stays unless eraseData.
export async function requestModuleRemoval(
  clusterId: string,
  module: string,
  eraseData = false,
  api: ApiClient = createBrowserApiClient(),
): Promise<AuditRequest> {
  return toAuditRequest(
    await api.delete<{ instructionId: string; expiresAt: string }>(
      `${bootstrapPath(clusterId)}/modules/${encodeURIComponent(module)}${eraseData ? "?data=erase" : ""}`,
    ),
  );
}

// Asks the connected agent to put a module to sleep or to wake it up (PUT, superadmin); its data stays.
export async function requestModuleStandby(
  clusterId: string,
  module: string,
  asleep: boolean,
  api: ApiClient = createBrowserApiClient(),
): Promise<AuditRequest> {
  return toAuditRequest(
    await api.put<{ instructionId: string; expiresAt: string }>(
      `${bootstrapPath(clusterId)}/modules/${encodeURIComponent(module)}/standby`,
      { asleep },
    ),
  );
}

// Asks the connected agent to move a service to the version it knows, or back to the previous one (PUT, superadmin).
export async function requestModuleVersion(
  clusterId: string,
  module: string,
  to: VersionTarget,
  api: ApiClient = createBrowserApiClient(),
): Promise<AuditRequest> {
  return toAuditRequest(
    await api.put<{ instructionId: string; expiresAt: string }>(
      `${bootstrapPath(clusterId)}/modules/${encodeURIComponent(module)}/version`,
      { to },
    ),
  );
}

// Asks the connected agent to change the automatic sleep and the economical mode of a service (PUT, superadmin).
export async function requestModuleSettings(
  clusterId: string,
  module: string,
  settings: ServiceSettings,
  api: ApiClient = createBrowserApiClient(),
): Promise<AuditRequest> {
  return toAuditRequest(
    await api.put<{ instructionId: string; expiresAt: string }>(
      `${bootstrapPath(clusterId)}/modules/${encodeURIComponent(module)}/settings`,
      settings,
    ),
  );
}

// Asks the connected agent to turn the automatic memory management on or off, or to change its limit (PUT, superadmin).
export async function requestMemoryPolicy(
  clusterId: string,
  policy: MemoryPolicy,
  api: ApiClient = createBrowserApiClient(),
): Promise<AuditRequest> {
  return toAuditRequest(
    await api.put<{ instructionId: string; expiresAt: string }>(
      `/api/clusters/${encodeURIComponent(clusterId)}/memory`,
      policy,
    ),
  );
}
