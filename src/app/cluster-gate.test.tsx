import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClusterRegistration } from "@/models";
import { createRegistration, getClusters } from "@/services/clusters.service";
import { getSetupStatus } from "@/services/setup.service";
import { REGISTRATION_POLL_INTERVAL_MS } from "@/hooks";
import { CONNECTED_HOLD_MS, ClusterGate } from "./cluster-gate";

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
function setConnected(connected: boolean): void {
  vi.mocked(getSetupStatus).mockResolvedValue({ clusterConnected: connected });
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
          },
        ]
      : [],
  );
}

// Clique sur « Générer la commande » du formulaire, avec le nom prérempli.
async function generate(): Promise<void> {
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Générer la commande" }),
    );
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

  it("attend l'agent après la commande, puis affiche le succès et ouvre la console", async () => {
    vi.mocked(createRegistration).mockImplementation(async () =>
      issue(60_000, "r1"),
    );
    render(<ClusterGate canRegister={true} />);

    await generate();
    expect(
      screen.getByText("Ce jeton n'est affiché qu'une fois"),
    ).toBeDefined();
    expect(screen.getByText("En attente de l'agent…")).toBeDefined();

    setConnected(true);
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(screen.getByText("Cluster connecté")).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();

    await advance(CONNECTED_HOLD_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("passe à l'expiration, puis génère une nouvelle commande", async () => {
    vi.mocked(createRegistration)
      .mockResolvedValueOnce(issue(10_000, "r1"))
      .mockResolvedValueOnce(issue(60_000, "r2"));
    render(<ClusterGate canRegister={true} />);
    await generate();

    await advance(10_000);
    expect(screen.getByText("Commande expirée")).toBeDefined();
    expect(screen.queryByText(/jeton-r1/)).toBeNull();

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Générer une nouvelle commande" }),
      );
    });

    expect(createRegistration).toHaveBeenCalledTimes(2);
    expect(vi.mocked(createRegistration).mock.calls[1][0]).toEqual({
      name: "devzone",
      environment: "dev",
    });
    expect(
      screen.getByText("Ce jeton n'est affiché qu'une fois"),
    ).toBeDefined();
    expect(screen.getByText(/--token jeton-r2/)).toBeDefined();
  });

  it("ne garde pas le jeton une fois l'écran quitté", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    vi.mocked(createRegistration).mockResolvedValue(issue(60_000, "r1"));
    const first = render(<ClusterGate canRegister={true} />);
    await generate();
    expect(screen.getByText(/--token jeton-r1/)).toBeDefined();

    first.unmount();
    render(<ClusterGate canRegister={true} />);

    expect(screen.queryByText(/jeton-r1/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Générer la commande" }),
    ).toBeDefined();
    expect(setItem).not.toHaveBeenCalled();
  });

  it("n'affiche aux autres rôles qu'un message, sans formulaire", () => {
    render(<ClusterGate canRegister={false} />);

    expect(
      screen.getByText(
        "La plateforme n'est connectée à aucun cluster. Un administrateur doit la configurer.",
      ),
    ).toBeDefined();
    expect(
      screen.queryByRole("button", { name: "Générer la commande" }),
    ).toBeNull();
  });
});
