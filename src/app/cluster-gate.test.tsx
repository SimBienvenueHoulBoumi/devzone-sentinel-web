import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClusterBase, ClusterRegistration } from "@/models";
import { createRegistration, getClusters } from "@/services/clusters.service";
import { getSetupStatus } from "@/services/setup.service";
import { REGISTRATION_POLL_INTERVAL_MS } from "@/hooks";
import { CONNECTED_HOLD_MS, ClusterGate } from "./cluster-gate";
import { t } from "@/i18n/testing";

const refresh = vi.fn();

// Le routeur est simulé : seul router.refresh compte pour l'ouverture de la console.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh }),
}));
vi.mock("@/services/clusters.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/clusters.service")>()),
  createRegistration: vi.fn(),
  getClusters: vi.fn(),
}));
vi.mock("@/services/setup.service", () => ({
  getSetupStatus: vi.fn(),
}));
vi.mock("@/services/bootstrap.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/bootstrap.service")>()),
  getClusterBootstrap: vi.fn(async () => ({
    catalog: [],
    argocdMemoryBytes: 0,
    request: null,
  })),
}));

// Enregistrement renvoyé par la création : jeton valable `ttlMs`, commande contenant le jeton.
function issue(ttlMs: number, id: string): ClusterRegistration {
  return {
    registrationId: id,
    token: `jeton-${id}`,
    expiresAt: new Date(Date.now() + ttlMs),
    command: `devzonectl agent install --token jeton-${id}`,
  };
}

// Laisse passer le temps simulé et les promesses en attente.
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

// Simule l'état du cluster côté API : connecté ou non.
function setConnected(connected: boolean, base?: ClusterBase): void {
  vi.mocked(getSetupStatus).mockResolvedValue({
    clusterConnected: connected,
    baseReady: base?.phase === "done",
  });
  vi.mocked(getClusters).mockResolvedValue(
    connected
      ? [
          {
            id: "c1",
            // Nom prérempli du formulaire : seul le cluster enregistré compte (#95).
            name: "devzone",
            environment: "dev",
            status: "connected",
            lastSeen: null,
            kubeVersion: "1.31",
            nodes: [],
            base: base ?? { allowed: true, modules: [] },
          },
        ]
      : [],
  );
}

// Clique sur « Générer la commande » du formulaire, avec le nom prérempli.
async function generate(): Promise<void> {
  fireEvent.change(screen.getByLabelText(t("setup.repoUrl")), {
    target: { value: "https://github.com/team/config.git" },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: t("setup.generate") }));
  });
}

describe("ClusterGate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    refresh.mockReset();
    vi.mocked(createRegistration).mockReset();
    vi.mocked(getSetupStatus).mockReset();
    vi.mocked(getClusters).mockReset();
    setConnected(false);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("waits for the agent, then asks for the services and opens the console once the base is installed", async () => {
    vi.mocked(createRegistration).mockImplementation(async () =>
      issue(60_000, "r1"),
    );
    render(<ClusterGate canRegister={true} />);

    await generate();
    expect(screen.getByText(t("setup.tokenOnce"))).toBeDefined();
    expect(screen.getByText(t("onboarding.steps.tokenUsed"))).toBeDefined();

    setConnected(true);
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(screen.getByText(t("setup.connected"))).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();

    await advance(CONNECTED_HOLD_MS);
    expect(
      screen.getByRole("heading", { name: t("onboarding.servicesTitle") }),
    ).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();

    setConnected(true, {
      allowed: true,
      phase: "done",
      modules: [{ name: "nexus", sync: "Synced", health: "Healthy" }],
    });
    await advance(3_000);
    expect(screen.getByText(t("onboarding.servicesReady"))).toBeDefined();
    await advance(CONNECTED_HOLD_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("opens directly on the services step when the cluster is connected but not configured", async () => {
    setConnected(true);
    render(<ClusterGate canRegister={false} step="services" />);
    await advance(0);
    expect(
      screen.getByRole("heading", { name: t("onboarding.servicesTitle") }),
    ).toBeDefined();
    expect(screen.getByText(t("onboarding.servicesWaiting"))).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("moves to expired, then generates a new command", async () => {
    vi.mocked(createRegistration)
      .mockResolvedValueOnce(issue(10_000, "r1"))
      .mockResolvedValueOnce(issue(60_000, "r2"));
    render(<ClusterGate canRegister={true} />);
    await generate();

    await advance(10_000);
    expect(screen.getByText(t("setup.expired"))).toBeDefined();
    expect(screen.queryByText(/jeton-r1/)).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: t("setup.renew") }));
    });

    expect(createRegistration).toHaveBeenCalledTimes(2);
    expect(vi.mocked(createRegistration).mock.calls[1][0]).toEqual({
      name: "devzone",
      environment: "dev",
      configRepo: {
        url: "https://github.com/team/config.git",
        branch: "",
        path: "",
      },
    });
    expect(screen.getByText(t("setup.tokenOnce"))).toBeDefined();
    expect(screen.getByText(/--token jeton-r2/)).toBeDefined();
  });

  it("does not keep the token once the screen is left", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    vi.mocked(createRegistration).mockResolvedValue(issue(60_000, "r1"));
    const first = render(<ClusterGate canRegister={true} />);
    await generate();
    expect(screen.getByText(/--token jeton-r1/)).toBeDefined();

    first.unmount();
    render(<ClusterGate canRegister={true} />);

    expect(screen.queryByText(/jeton-r1/)).toBeNull();
    expect(
      screen.getByRole("button", { name: t("setup.generate") }),
    ).toBeDefined();
    expect(setItem).not.toHaveBeenCalled();
  });

  it("shows other roles only a message, without a form", () => {
    render(<ClusterGate canRegister={false} />);

    expect(screen.getByText(t("setup.configRequiredText"))).toBeDefined();
    expect(
      screen.queryByRole("button", { name: t("setup.generate") }),
    ).toBeNull();
  });
});
