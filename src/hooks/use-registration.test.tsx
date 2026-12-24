import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NO_PROGRESS,
  type Cluster,
  type ClusterRegistrationRequest,
} from "@/models";
import { createRegistration, getClusters } from "@/services/clusters.service";
import { ForbiddenError } from "@/services/http";
import {
  findRegistered,
  progressOf,
  REGISTRATION_POLL_INTERVAL_MS,
  useRegistration,
} from "./use-registration";

// Les services sont simulés : le hook ne doit qu'orchestrer création, attente et expiration.
vi.mock("@/services/clusters.service", () => ({
  createRegistration: vi.fn(),
  getClusters: vi.fn(),
}));

const REQUEST: ClusterRegistrationRequest = {
  name: "devzone",
  environment: "dev",
};

// Fabrique une réponse de création dont le jeton expire dans `ttlMs`.
function registrationExpiringIn(ttlMs: number, id = "r1") {
  return {
    registrationId: id,
    token: `jeton-${id}`,
    expiresAt: new Date(Date.now() + ttlMs),
    command: `devzonectl agent install --token jeton-${id}`,
  };
}

// Fixe la visibilité de l'onglet : le minuteur ne démarre que pour un onglet visible.
function setVisible(): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => "visible",
  });
}

// Laisse passer le temps simulé et les promesses en attente, dans un act pour React.
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

// Clusters connus de la plateforme : chaque nom donné est un cluster connecté.
function setWatch(...connectedNames: string[]): void {
  vi.mocked(getClusters).mockResolvedValue(
    connectedNames.map((name, i) => ({
      id: `c${i + 1}`,
      name,
      environment: "dev" as const,
      status: "connected" as const,
      lastSeen: null,
      kubeVersion: "1.31",
      nodes: [],
    })),
  );
}

// Cluster « devzone » tel que l'API le décrit à une étape donnée de l'installation de son agent.
function devzoneCluster(overrides: Partial<Cluster> = {}): Cluster {
  return {
    id: "c1",
    name: "devzone",
    environment: "dev",
    status: "pending",
    lastSeen: null,
    kubeVersion: "",
    nodes: [],
    ...overrides,
  };
}

describe("findRegistered", () => {
  it("ignores the console host cluster even when it bears the same name", () => {
    // Entrée du cluster hôte : renvoyée en tête pour le superadmin, sans id ni état.
    const host = {
      name: "devzone",
      kubeVersion: "v1.31.0",
      nodes: [{ name: "devzone" }],
    } as unknown as Cluster;

    expect(findRegistered([host], "devzone")).toBeUndefined();
    expect(progressOf(findRegistered([host], "devzone"))).toEqual(NO_PROGRESS);
    expect(findRegistered([host, devzoneCluster()], "devzone")?.id).toBe("c1");
  });
});

describe("progressOf", () => {
  it("reports nothing while the cluster is not listed", () => {
    expect(progressOf(undefined)).toEqual(NO_PROGRESS);
  });

  it("reports the token as used once the cluster is listed as pending", () => {
    expect(progressOf(devzoneCluster())).toEqual({
      ...NO_PROGRESS,
      tokenUsed: true,
    });
  });

  it("reports the agent connected before its first inventory", () => {
    expect(progressOf(devzoneCluster({ status: "connected" }))).toEqual({
      ...NO_PROGRESS,
      tokenUsed: true,
      agentConnected: true,
    });
  });

  it("reports the inventory from the nodes or the Kubernetes version", () => {
    expect(
      progressOf(
        devzoneCluster({
          status: "connected",
          nodes: [{ name: "n1", ready: true }],
        }),
      ).inventoryReceived,
    ).toBe(true);
    expect(
      progressOf(devzoneCluster({ status: "connected", kubeVersion: "v1.34" }))
        .inventoryReceived,
    ).toBe(true);
  });

  it("flags an agent that stopped answering, keeping the steps it reached", () => {
    expect(
      progressOf(devzoneCluster({ status: "unreachable", kubeVersion: "v1" })),
    ).toEqual({
      tokenUsed: true,
      agentConnected: true,
      inventoryReceived: true,
      unreachable: true,
    });
  });
});

describe("useRegistration", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisible();
    vi.mocked(createRegistration).mockReset();
    vi.mocked(getClusters).mockReset();
    setWatch();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("starts at the input step, without a command", () => {
    const { result } = renderHook(() => useRegistration());

    expect(result.current.phase).toBe("idle");
    expect(result.current.registration).toBeNull();
  });

  it("moves to waiting with the command after creation", async () => {
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(60_000),
    );
    const { result } = renderHook(() => useRegistration());

    await act(async () => {
      await result.current.submit(REQUEST);
    });

    expect(createRegistration).toHaveBeenCalledWith(REQUEST);
    expect(result.current.phase).toBe("waiting");
    expect(result.current.registration?.command).toContain("--token jeton-r1");
  });

  it("stays waiting while the cluster is not connected, then moves to connected", async () => {
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(60_000),
    );
    const { result } = renderHook(() => useRegistration());
    await act(async () => {
      await result.current.submit(REQUEST);
    });
    await advance(0);
    expect(getClusters).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe("waiting");

    setWatch("devzone");
    await advance(REGISTRATION_POLL_INTERVAL_MS);

    expect(result.current.phase).toBe("connected");
    expect(result.current.clusterName).toBe("devzone");
  });

  it("ignores another cluster already connected (#95)", async () => {
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(60_000),
    );
    setWatch("lab-1");
    const { result } = renderHook(() => useRegistration());
    await act(async () => {
      await result.current.submit(REQUEST);
    });
    await advance(REGISTRATION_POLL_INTERVAL_MS);

    expect(result.current.phase).toBe("waiting");
    expect(result.current.clusterName).toBeNull();

    setWatch("lab-1", "devzone");
    await advance(REGISTRATION_POLL_INTERVAL_MS);

    expect(result.current.phase).toBe("connected");
    expect(result.current.clusterName).toBe("devzone");
  });

  it("follows the agent step by step and opens only after the first inventory", async () => {
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(60_000),
    );
    const { result } = renderHook(() => useRegistration());
    await act(async () => {
      await result.current.submit(REQUEST);
    });
    await advance(0);
    expect(result.current.progress).toEqual(NO_PROGRESS);

    vi.mocked(getClusters).mockResolvedValue([devzoneCluster()]);
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(result.current.progress.tokenUsed).toBe(true);
    expect(result.current.phase).toBe("waiting");

    vi.mocked(getClusters).mockResolvedValue([
      devzoneCluster({ status: "connected" }),
    ]);
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(result.current.progress.agentConnected).toBe(true);
    expect(result.current.phase).toBe("waiting");

    vi.mocked(getClusters).mockResolvedValue([
      devzoneCluster({ status: "connected", kubeVersion: "v1.34.1" }),
    ]);
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(result.current.phase).toBe("connected");
  });

  it("keeps following the agent after the expiry once the token is used", async () => {
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(5_000),
    );
    vi.mocked(getClusters).mockResolvedValue([devzoneCluster()]);
    const { result } = renderHook(() => useRegistration());
    await act(async () => {
      await result.current.submit(REQUEST);
    });
    await advance(0);
    expect(result.current.progress.tokenUsed).toBe(true);

    await advance(5_000);
    expect(result.current.phase).toBe("waiting");

    vi.mocked(getClusters).mockResolvedValue([
      devzoneCluster({ status: "connected", kubeVersion: "v1.34.1" }),
    ]);
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(result.current.phase).toBe("connected");
  });

  it("reports a failed read and reads again on recheck", async () => {
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(60_000),
    );
    vi.mocked(getClusters).mockRejectedValue(new Error("down"));
    const { result } = renderHook(() => useRegistration());
    await act(async () => {
      await result.current.submit(REQUEST);
    });
    await advance(0);
    expect(result.current.watchFailed).toBe(true);

    vi.mocked(getClusters).mockResolvedValue([devzoneCluster()]);
    await act(async () => {
      result.current.recheck();
    });
    await advance(0);
    expect(result.current.watchFailed).toBe(false);
    expect(result.current.progress.tokenUsed).toBe(true);
  });

  it("moves to expired when the token expires and stops refreshing", async () => {
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(10_000),
    );
    const { result } = renderHook(() => useRegistration());
    await act(async () => {
      await result.current.submit(REQUEST);
    });

    await advance(10_000);

    expect(result.current.phase).toBe("expired");
    const callsAtExpiry = vi.mocked(getClusters).mock.calls.length;
    await advance(REGISTRATION_POLL_INTERVAL_MS * 3);
    expect(vi.mocked(getClusters).mock.calls.length).toBe(callsAtExpiry);
  });

  it("renews the command with the same request after expiry", async () => {
    vi.mocked(createRegistration)
      .mockResolvedValueOnce(registrationExpiringIn(10_000, "r1"))
      .mockResolvedValueOnce(registrationExpiringIn(60_000, "r2"));
    const { result } = renderHook(() => useRegistration());
    await act(async () => {
      await result.current.submit(REQUEST);
    });
    await advance(10_000);
    expect(result.current.phase).toBe("expired");

    await act(async () => {
      await result.current.renew();
    });

    expect(createRegistration).toHaveBeenLastCalledWith(REQUEST);
    expect(result.current.phase).toBe("waiting");
    expect(result.current.registration?.registrationId).toBe("r2");
  });

  it("keeps an error message without leaving the input when creation is refused", async () => {
    vi.mocked(createRegistration).mockRejectedValue(new ForbiddenError());
    const { result } = renderHook(() => useRegistration());

    await act(async () => {
      await result.current.submit(REQUEST);
    });

    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toBe("registration.errors.forbidden");
  });

  it("writes nothing to browser storage and starts empty after unmount", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    vi.mocked(createRegistration).mockResolvedValue(
      registrationExpiringIn(60_000),
    );
    const first = renderHook(() => useRegistration());
    await act(async () => {
      await first.result.current.submit(REQUEST);
    });

    first.unmount();
    const second = renderHook(() => useRegistration());

    expect(setItem).not.toHaveBeenCalled();
    expect(second.result.current.phase).toBe("idle");
    expect(second.result.current.registration).toBeNull();
  });
});
