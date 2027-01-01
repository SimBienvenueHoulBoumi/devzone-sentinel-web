import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClusterBootstrap } from "@/models";
import {
  getClusterBootstrap,
  requestClusterBootstrap,
  requestModuleRemoval,
  requestModuleStandby,
  requestMemoryPolicy,
  requestModuleSettings,
  requestModuleVersion,
} from "@/services/bootstrap.service";
import { ApiError, ForbiddenError, NotFoundError } from "@/services/http";
import {
  bootstrapLaunchMessage,
  bootstrapLoadMessage,
  moduleRemovalMessage,
  moduleStandbyMessage,
  moduleSettingsMessage,
  moduleVersionMessage,
} from "./cluster-bootstrap-errors";
import {
  BOOTSTRAP_POLL_INTERVAL_MS,
  MEMORY_POLICY,
  useClusterBootstrap,
} from "./use-cluster-bootstrap";

vi.mock("@/services/bootstrap.service", () => ({
  getClusterBootstrap: vi.fn(),
  requestClusterBootstrap: vi.fn(),
  requestModuleRemoval: vi.fn(),
  requestModuleStandby: vi.fn(),
  requestModuleVersion: vi.fn(),
  requestMemoryPolicy: vi.fn(),
  requestModuleSettings: vi.fn(),
}));

const NOW = new Date("2026-12-20T12:00:00Z");

const CATALOG: ClusterBootstrap = {
  catalog: [{ name: "traefik", memoryBytes: 256 }],
  argocdMemoryBytes: 1024,
  request: null,
};

function answered(accepted: boolean): ClusterBootstrap {
  return {
    ...CATALOG,
    request: {
      modules: ["traefik"],
      actor: "alice",
      requestedAt: NOW.toISOString(),
      answered: true,
      accepted,
      ...(accepted ? {} : { error: "busy" as const }),
    },
  };
}

const PENDING: ClusterBootstrap = {
  ...CATALOG,
  request: { ...answered(true).request!, answered: false, accepted: false },
};

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useClusterBootstrap", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.mocked(getClusterBootstrap).mockReset().mockResolvedValue(CATALOG);
    vi.mocked(requestClusterBootstrap)
      .mockReset()
      .mockResolvedValue({
        instructionId: "i1",
        expiresAt: new Date(NOW.getTime() + 60_000),
      });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("stays idle without a selected cluster", () => {
    const { result } = renderHook(() => useClusterBootstrap(null));
    expect(result.current.bootstrap.status).toBe("idle");
    expect(getClusterBootstrap).not.toHaveBeenCalled();
  });

  it("loads the catalog of the selected cluster", async () => {
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    expect(result.current.bootstrap.status).toBe("loading");
    await advance(0);
    expect(result.current.bootstrap).toEqual({
      status: "ready",
      bootstrap: CATALOG,
    });
  });

  it("maps a load failure to a message", async () => {
    vi.mocked(getClusterBootstrap).mockRejectedValue(new ForbiddenError());
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    expect(result.current.bootstrap).toEqual({
      status: "error",
      message: "base.errors.loadForbidden",
    });
  });

  it("sends the request then polls until the agent answers", async () => {
    const onAnswered = vi.fn();
    const { result } = renderHook(() =>
      useClusterBootstrap("c1", "c1", onAnswered),
    );
    await advance(0);
    vi.mocked(getClusterBootstrap)
      .mockResolvedValueOnce(PENDING)
      .mockResolvedValueOnce(answered(true));

    act(() => result.current.launch(["traefik"]));
    expect(result.current.launching).toBe(true);
    await advance(0);
    expect(requestClusterBootstrap).toHaveBeenCalledWith("c1", ["traefik"], {});
    expect(result.current.waiting).toBe(true);

    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.waiting).toBe(true);
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.waiting).toBe(false);
    expect(result.current.bootstrap).toEqual({
      status: "ready",
      bootstrap: answered(true),
    });
    expect(result.current.launchError).toBeNull();
    expect(onAnswered).toHaveBeenCalledTimes(1);
  });

  it("reports a refused request with the API code", async () => {
    vi.mocked(requestClusterBootstrap).mockRejectedValue(
      new ApiError(409, "conflict", "insufficient_memory"),
    );
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    act(() => result.current.launch(["traefik"]));
    await advance(0);
    expect(result.current.waiting).toBe(false);
    expect(result.current.launchError).toBe("base.errors.insufficientMemory");
  });

  it("gives up when the instruction expires without an answer", async () => {
    vi.mocked(requestClusterBootstrap).mockResolvedValue({
      instructionId: "i1",
      expiresAt: new Date(NOW.getTime() + BOOTSTRAP_POLL_INTERVAL_MS),
    });
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    vi.mocked(getClusterBootstrap).mockResolvedValue(PENDING);
    act(() => result.current.launch(["traefik"]));
    await advance(0);
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.waiting).toBe(false);
    expect(result.current.launchError).toBe("base.errors.timeout");
  });

  it("removes a module then polls until the agent answers", async () => {
    vi.mocked(requestModuleRemoval).mockResolvedValue({
      instructionId: "r1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const onAnswered = vi.fn();
    const { result } = renderHook(() =>
      useClusterBootstrap("c1", "c1", onAnswered),
    );
    await advance(0);
    const removal = {
      module: "traefik",
      actor: "alice",
      requestedAt: NOW.toISOString(),
      answered: false,
      accepted: false,
    };
    vi.mocked(getClusterBootstrap)
      .mockResolvedValueOnce({ ...CATALOG, removal })
      .mockResolvedValueOnce({
        ...CATALOG,
        removal: { ...removal, answered: true, accepted: true },
      });

    act(() => result.current.remove("traefik"));
    expect(result.current.removing).toBe("traefik");
    await advance(0);
    expect(requestModuleRemoval).toHaveBeenCalledWith("c1", "traefik", false);

    // No bootstrap can start while a removal is pending.
    act(() => result.current.launch(["traefik"]));
    expect(requestClusterBootstrap).not.toHaveBeenCalled();

    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.removing).toBe("traefik");
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.removing).toBeNull();
    expect(result.current.removeError).toBeNull();
    expect(onAnswered).toHaveBeenCalledTimes(1);
  });

  it("reports a refused removal with the API code", async () => {
    vi.mocked(requestModuleRemoval).mockRejectedValue(
      new ApiError(409, "conflict", "module_not_installed"),
    );
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    act(() => result.current.remove("harbor"));
    await advance(0);
    expect(result.current.removing).toBeNull();
    expect(result.current.removeError).toBe("base.removeErrors.notInstalled");
  });

  it("puts a module to sleep then polls until the agent answers", async () => {
    vi.mocked(requestModuleStandby).mockResolvedValue({
      instructionId: "s1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const onAnswered = vi.fn();
    const { result } = renderHook(() =>
      useClusterBootstrap("c1", "c1", onAnswered),
    );
    await advance(0);
    const standby = {
      module: "gitlab",
      asleep: true,
      actor: "alice",
      requestedAt: NOW.toISOString(),
      answered: false,
      accepted: false,
    };
    vi.mocked(getClusterBootstrap)
      .mockResolvedValueOnce({ ...CATALOG, standby })
      .mockResolvedValueOnce({
        ...CATALOG,
        standby: { ...standby, answered: true, accepted: true },
      });

    act(() => result.current.setAsleep("gitlab", true));
    expect(result.current.switching).toBe("gitlab");
    await advance(0);
    expect(requestModuleStandby).toHaveBeenCalledWith("c1", "gitlab", true);

    // Nothing else can start meanwhile.
    vi.mocked(requestModuleRemoval).mockClear();
    act(() => result.current.remove("traefik"));
    expect(requestModuleRemoval).not.toHaveBeenCalled();

    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.switching).toBe("gitlab");
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.switching).toBeNull();
    expect(result.current.standbyError).toBeNull();
    expect(onAnswered).toHaveBeenCalledTimes(1);
  });

  it("gives up on a standby the agent never answers", async () => {
    vi.mocked(requestModuleStandby).mockResolvedValue({
      instructionId: "s1",
      expiresAt: new Date(NOW.getTime() + 1_000),
    });
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    act(() => result.current.setAsleep("gitlab", false));
    await advance(0);
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.switching).toBeNull();
    expect(result.current.standbyError).toBe("base.errors.timeout");
  });

  it("asks for a version then polls until the agent answers", async () => {
    vi.mocked(requestModuleVersion).mockResolvedValue({
      instructionId: "v1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    const version = {
      module: "gitlab",
      to: "new" as const,
      version: "19.6.4",
      actor: "alice",
      requestedAt: NOW.toISOString(),
      answered: true,
      accepted: true,
    };
    vi.mocked(getClusterBootstrap)
      .mockResolvedValueOnce({
        ...CATALOG,
        version: { ...version, answered: false },
      })
      .mockResolvedValueOnce({ ...CATALOG, version });

    act(() => result.current.setVersion("gitlab", "new"));
    await advance(0);
    expect(requestModuleVersion).toHaveBeenCalledWith("c1", "gitlab", "new");
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.moving).toBe("gitlab");
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.moving).toBeNull();
    expect(result.current.versionError).toBeNull();
  });

  it.each([
    [new ForbiddenError(), "serviceUpdate.errors.forbidden"],
    [new ApiError(409, "", "no_version"), "serviceUpdate.errors.noVersion"],
    [new ApiError(409, "", "module_asleep"), "serviceUpdate.errors.asleep"],
    [new ApiError(409, "", "module_updating"), "base.refusals.busy"],
    [new Error("x"), "serviceUpdate.errors.failed"],
  ])("maps the version failure %s", (error, key) => {
    expect(moduleVersionMessage(error)).toBe(key);
  });

  it("asks for settings then polls until the agent answers", async () => {
    vi.mocked(requestModuleSettings).mockResolvedValue({
      instructionId: "s1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    const wanted = { idleAfter: 7200, economy: true };
    vi.mocked(getClusterBootstrap).mockResolvedValueOnce({
      ...CATALOG,
      settings: {
        ...wanted,
        module: "gitlab",
        actor: "alice",
        requestedAt: NOW.toISOString(),
        answered: true,
        accepted: true,
      },
    });
    act(() => result.current.setSettings("gitlab", wanted));
    await advance(0);
    expect(requestModuleSettings).toHaveBeenCalledWith("c1", "gitlab", wanted);
    expect(result.current.tuning).toBe("gitlab");
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.tuning).toBeNull();
    expect(result.current.settingsError).toBeNull();
  });

  it("sets the memory policy of the cluster the same way", async () => {
    vi.mocked(requestMemoryPolicy).mockResolvedValue({
      instructionId: "m1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    const { result } = renderHook(() => useClusterBootstrap("c1"));
    await advance(0);
    const memory = { automatic: false, limit: 80 };
    vi.mocked(getClusterBootstrap).mockResolvedValueOnce({
      ...CATALOG,
      settings: {
        module: "",
        memory,
        actor: "alice",
        requestedAt: NOW.toISOString(),
        answered: true,
        accepted: true,
      },
    });
    act(() => result.current.setMemoryPolicy(memory));
    await advance(0);
    expect(requestMemoryPolicy).toHaveBeenCalledWith("c1", memory);
    expect(result.current.tuning).toBe(MEMORY_POLICY);
    await advance(BOOTSTRAP_POLL_INTERVAL_MS);
    expect(result.current.tuning).toBeNull();
  });

  it.each([
    [new ForbiddenError(), "memory.errors.forbidden"],
    [
      new ApiError(409, "", "settings_unsupported"),
      "memory.errors.unsupported",
    ],
    [new Error("x"), "memory.errors.failed"],
  ])("maps the settings failure %s", (error, key) => {
    expect(moduleSettingsMessage(error)).toBe(key);
  });

  it("starts over for a new selection", async () => {
    const { result, rerender } = renderHook(
      ({ key }) => useClusterBootstrap("c1", key),
      { initialProps: { key: 1 } },
    );
    await advance(0);
    vi.mocked(requestClusterBootstrap).mockRejectedValue(new Error("x"));
    act(() => result.current.launch(["traefik"]));
    await advance(0);
    expect(result.current.launchError).toBe("base.errors.launchFailed");

    rerender({ key: 2 });
    expect(result.current.launchError).toBeNull();
    expect(result.current.bootstrap.status).toBe("loading");
  });
});

describe("bootstrap error messages", () => {
  it.each([
    [new ForbiddenError(), "base.errors.launchForbidden"],
    [new NotFoundError(), "base.errors.launchUnknown"],
    [new ApiError(400, "", "invalid_modules"), "base.errors.invalidModules"],
    [new ApiError(409, "", "profile_unknown"), "base.errors.profileUnknown"],
    [new ApiError(409, "", "bootstrap_not_allowed"), "base.errors.notAllowed"],
    [new ApiError(400, "", "invalid_domain"), "base.errors.invalidDomain"],
    [new ApiError(503, ""), "base.errors.launchUnavailable"],
    [new Error("x"), "base.errors.launchFailed"],
  ])("maps a launch failure %#", (error, key) => {
    expect(bootstrapLaunchMessage(error)).toBe(key);
  });

  it.each([
    [new ForbiddenError(), "base.removeErrors.forbidden"],
    [new NotFoundError(), "base.errors.launchUnknown"],
    [
      new ApiError(400, "", "invalid_modules"),
      "base.removeErrors.invalidModule",
    ],
    [new ApiError(409, "", "bootstrap_not_allowed"), "base.errors.notAllowed"],
    [new ApiError(503, ""), "base.errors.launchUnavailable"],
    [new Error("x"), "base.removeErrors.failed"],
  ])("maps a removal failure %#", (error, key) => {
    expect(moduleRemovalMessage(error)).toBe(key);
  });

  it.each([
    [new ForbiddenError(), "base.standbyErrors.forbidden"],
    [new NotFoundError(), "base.errors.launchUnknown"],
    [new ApiError(409, "", "bootstrap_not_allowed"), "base.errors.notAllowed"],
    [
      new ApiError(409, "", "module_not_installed"),
      "base.removeErrors.notInstalled",
    ],
    [
      new ApiError(409, "", "standby_unsupported"),
      "base.standbyErrors.unsupported",
    ],
    [new ApiError(503, ""), "base.errors.launchUnavailable"],
    [new Error("x"), "base.standbyErrors.failed"],
  ])("maps a standby failure %#", (error, key) => {
    expect(moduleStandbyMessage(error)).toBe(key);
  });

  it("maps load failures", () => {
    expect(bootstrapLoadMessage(new ApiError(503, ""))).toBe(
      "base.errors.loadUnavailable",
    );
    expect(bootstrapLoadMessage(new Error("x"))).toBe("base.errors.loadFailed");
  });
});
