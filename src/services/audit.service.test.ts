import { describe, expect, it, vi } from "vitest";
import type { AuditReport } from "@/models";
import { NotFoundError, type ApiClient } from "@/services/http";
import {
  getClusterAudit,
  requestClusterAudit,
  toAuditRequest,
  toClusterAudit,
} from "./audit.service";

// Minimal fake client: each test sets GET or POST response.
function fakeApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    ...overrides,
  };
}

const REPORT: AuditReport = {
  clusterId: "c1",
  generatedAt: "2026-12-20T12:00:02Z",
  checks: [
    { id: "image-without-tag", ok: true, findings: [] },
    {
      id: "container-root",
      ok: false,
      findings: [
        {
          namespace: "devzone-apps",
          kind: "Pod",
          name: "shop-api-1",
          container: "api",
          message: "container may run as root",
        },
      ],
    },
    { id: "missing-resource-limits", ok: true, findings: [] },
    { id: "ingress-without-tls", ok: true, findings: [] },
  ],
};

describe("getClusterAudit", () => {
  it("reads GET /api/clusters/{id}/audit and converts the date without mutating the response", async () => {
    const get = vi.fn().mockResolvedValue(REPORT);
    const audit = await getClusterAudit("cluster/1", fakeApi({ get }));

    expect(get).toHaveBeenCalledWith("/api/clusters/cluster%2F1/audit");
    expect(audit.generatedAt).toBeInstanceOf(Date);
    expect(audit.generatedAt.toISOString()).toBe("2026-12-20T12:00:02.000Z");
    expect(audit.checks).toEqual(REPORT.checks);
    expect(REPORT.generatedAt).toBe("2026-12-20T12:00:02Z");
  });

  it("propagates NotFoundError when no report exists yet", async () => {
    const get = vi.fn().mockRejectedValue(new NotFoundError());

    await expect(
      getClusterAudit("c1", fakeApi({ get })),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("requestClusterAudit", () => {
  it("sends POST /api/clusters/{id}/audit and converts the expiration to Date", async () => {
    const post = vi.fn().mockResolvedValue({
      instructionId: "i1",
      expiresAt: "2026-12-20T12:01:00Z",
    });

    const request = await requestClusterAudit("c1", fakeApi({ post }));

    expect(post).toHaveBeenCalledWith("/api/clusters/c1/audit", {});
    expect(request.instructionId).toBe("i1");
    expect(request.expiresAt).toBeInstanceOf(Date);
    expect(request.expiresAt.toISOString()).toBe("2026-12-20T12:01:00.000Z");
  });
});

describe("conversion helpers", () => {
  it("do not mutate the received responses", () => {
    const rawReport = { ...REPORT };
    const rawRequest = {
      instructionId: "i1",
      expiresAt: "2026-12-20T12:01:00Z",
    };

    toClusterAudit(rawReport);
    toAuditRequest(rawRequest);

    expect(rawReport.generatedAt).toBe("2026-12-20T12:00:02Z");
    expect(rawRequest.expiresAt).toBe("2026-12-20T12:01:00Z");
  });
});
