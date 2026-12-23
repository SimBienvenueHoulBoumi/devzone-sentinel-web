import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClusterAudit } from "@/models";
import { getClusterAudit, requestClusterAudit } from "@/services/audit.service";
import { ApiError, ForbiddenError, NotFoundError } from "@/services/http";
import { AUDIT_POLL_INTERVAL_MS, useClusterAudit } from "./use-cluster-audit";

vi.mock("@/services/audit.service", () => ({
  getClusterAudit: vi.fn(),
  requestClusterAudit: vi.fn(),
}));

const NOW = new Date("2026-12-20T12:00:00Z");

// Build a minimal cluster audit report with a controlled generation date.
function report(generatedAt: string, allOk = false): ClusterAudit {
  return {
    clusterId: "c1",
    generatedAt: new Date(generatedAt),
    checks: [
      {
        id: "image-without-tag",
        ok: allOk,
        findings: allOk
          ? []
          : [
              {
                namespace: "shop",
                kind: "Pod",
                name: "api-1",
                container: "api",
                message: "image has no tag",
              },
            ],
      },
      { id: "container-root", ok: true, findings: [] },
      { id: "missing-resource-limits", ok: true, findings: [] },
      { id: "ingress-without-tls", ok: true, findings: [] },
    ],
  };
}

// Flush fake timers and pending promises inside act.
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useClusterAudit", () => {
  const initial = report("2026-12-20T11:59:00Z");

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.mocked(getClusterAudit).mockReset();
    vi.mocked(requestClusterAudit).mockReset();
    vi.mocked(getClusterAudit).mockResolvedValue(initial);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("stays idle without a selected cluster", () => {
    const { result } = renderHook(() => useClusterAudit(null));

    expect(result.current.audit.status).toBe("idle");
    expect(getClusterAudit).not.toHaveBeenCalled();
  });

  it("loads the latest cluster report then becomes ready", async () => {
    const { result } = renderHook(() => useClusterAudit("c1"));
    expect(result.current.audit.status).toBe("loading");

    await advance(0);

    expect(getClusterAudit).toHaveBeenCalledWith("c1");
    expect(result.current.audit).toEqual({ status: "ready", report: initial });
  });

  it("shows the empty state on 404 and the error on a refusal", async () => {
    vi.mocked(getClusterAudit).mockRejectedValueOnce(new NotFoundError());
    const empty = renderHook(() => useClusterAudit("c1"));
    await advance(0);
    expect(empty.result.current.audit).toEqual({ status: "empty" });
    empty.unmount();

    vi.mocked(getClusterAudit).mockRejectedValueOnce(new ForbiddenError());
    const forbidden = renderHook(() => useClusterAudit("c2"));
    await advance(0);
    expect(forbidden.result.current.audit.status).toBe("error");
    if (forbidden.result.current.audit.status === "error") {
      expect(forbidden.result.current.audit.message).toBe(
        "audit.errors.loadForbidden",
      );
    }
  });

  it("launches an audit, waits, then reloads the fresh report", async () => {
    const oldReport = report("2026-12-20T11:59:00Z");
    const freshReport = report("2026-12-20T12:00:05Z", true);
    vi.mocked(getClusterAudit)
      .mockResolvedValueOnce(oldReport)
      .mockResolvedValueOnce(oldReport)
      .mockResolvedValueOnce(freshReport);
    vi.mocked(requestClusterAudit).mockResolvedValue({
      instructionId: "i1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const { result } = renderHook(() => useClusterAudit("c1"));
    await advance(0);
    expect(result.current.audit).toEqual({
      status: "ready",
      report: oldReport,
    });

    act(() => result.current.launch());
    await advance(0);

    expect(requestClusterAudit).toHaveBeenCalledWith("c1");
    expect(result.current.waiting).toBe(true);
    expect(result.current.launching).toBe(false);

    await advance(AUDIT_POLL_INTERVAL_MS);
    expect(getClusterAudit).toHaveBeenCalledTimes(2);
    expect(result.current.waiting).toBe(true);

    await advance(AUDIT_POLL_INTERVAL_MS);
    expect(getClusterAudit).toHaveBeenCalledTimes(3);
    expect(result.current.waiting).toBe(false);
    expect(result.current.audit).toEqual({
      status: "ready",
      report: freshReport,
    });
  });

  it("stays waiting after a polling 404 and accepts the first report", async () => {
    vi.mocked(getClusterAudit)
      .mockRejectedValueOnce(new NotFoundError())
      .mockRejectedValueOnce(new NotFoundError())
      .mockResolvedValueOnce(report("2026-12-20T12:00:05Z"));
    vi.mocked(requestClusterAudit).mockResolvedValue({
      instructionId: "i1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const { result } = renderHook(() => useClusterAudit("c1"));
    await advance(0);
    expect(result.current.audit.status).toBe("empty");

    act(() => result.current.launch());
    await advance(0);
    await advance(AUDIT_POLL_INTERVAL_MS);
    expect(result.current.waiting).toBe(true);

    await advance(AUDIT_POLL_INTERVAL_MS);
    expect(result.current.waiting).toBe(false);
    expect(result.current.audit.status).toBe("ready");
  });

  it("reports an unreachable cluster when POST returns 503", async () => {
    vi.mocked(requestClusterAudit).mockRejectedValue(
      new ApiError(503, "unavailable"),
    );
    const { result } = renderHook(() => useClusterAudit("c1"));
    await advance(0);

    act(() => result.current.launch());
    await advance(0);

    expect(result.current.launching).toBe(false);
    expect(result.current.waiting).toBe(false);
    expect(result.current.launchError).toBe("audit.errors.launchUnavailable");
  });

  it("stops waiting and polling when the drawer closes", async () => {
    vi.mocked(requestClusterAudit).mockResolvedValue({
      instructionId: "i1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const { result, rerender } = renderHook(
      ({ id, revision }: { id: string | null; revision: number }) =>
        useClusterAudit(id, revision),
      { initialProps: { id: "c1" as string | null, revision: 1 } },
    );
    await advance(0);
    act(() => result.current.launch());
    await advance(0);
    expect(result.current.waiting).toBe(true);

    rerender({ id: null, revision: 2 });
    await advance(0);

    expect(result.current.waiting).toBe(false);
    expect(result.current.audit.status).toBe("idle");
    const calls = vi.mocked(getClusterAudit).mock.calls.length;
    await advance(AUDIT_POLL_INTERVAL_MS * 3);
    expect(vi.mocked(getClusterAudit).mock.calls.length).toBe(calls);
  });

  it("stops waiting and notifies the user on expiration", async () => {
    vi.mocked(requestClusterAudit).mockResolvedValue({
      instructionId: "i1",
      expiresAt: new Date(NOW.getTime() + AUDIT_POLL_INTERVAL_MS * 2),
    });
    const { result } = renderHook(() => useClusterAudit("c1"));
    await advance(0);

    act(() => result.current.launch());
    await advance(0);
    await advance(AUDIT_POLL_INTERVAL_MS);
    expect(result.current.waiting).toBe(true);
    const callsBeforeExpiry = vi.mocked(getClusterAudit).mock.calls.length;

    await advance(AUDIT_POLL_INTERVAL_MS);

    expect(result.current.waiting).toBe(false);
    expect(result.current.launchError).toBe("audit.errors.timeout");
    expect(vi.mocked(getClusterAudit).mock.calls.length).toBe(
      callsBeforeExpiry,
    );
  });
});
