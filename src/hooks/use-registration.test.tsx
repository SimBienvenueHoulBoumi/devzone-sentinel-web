import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClusterRegistrationRequest } from "@/models";
import { createRegistration, getClusters } from "@/services/clusters.service";
import { ForbiddenError } from "@/services/http";
import {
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

  it("démarre à l'étape de saisie, sans commande", () => {
    const { result } = renderHook(() => useRegistration());

    expect(result.current.phase).toBe("idle");
    expect(result.current.registration).toBeNull();
  });

  it("passe en attente avec la commande après la création", async () => {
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

  it("reste en attente tant que le cluster n'est pas connecté, puis passe en connecté", async () => {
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

  it("passe en expiré à l'échéance du jeton et arrête l'actualisation", async () => {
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

  it("renouvelle la commande avec la même demande après expiration", async () => {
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

  it("garde un message d'erreur sans quitter la saisie quand la création est refusée", async () => {
    vi.mocked(createRegistration).mockRejectedValue(new ForbiddenError());
    const { result } = renderHook(() => useRegistration());

    await act(async () => {
      await result.current.submit(REQUEST);
    });

    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toContain("droit");
  });

  it("n'écrit rien dans le stockage du navigateur et repart vide après démontage", async () => {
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
