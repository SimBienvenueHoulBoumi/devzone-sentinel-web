import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REGISTRATION_POLL_INTERVAL_MS } from "@/hooks";
import type { Cluster, ClusterRegistration } from "@/models";
import { getAccess } from "@/services/access.service";
import { createRegistration, getClusters } from "@/services/clusters.service";
import { ForbiddenError, ValidationError } from "@/services/http";
import { getSetupStatus } from "@/services/setup.service";
import {
  getActivityRetention,
  updateActivityRetention,
} from "@/services/settings.service";
import ConfigurationPage from "./page";
import { CLUSTERS_REFRESH_INTERVAL_MS } from "./ConfigurationView";
import { CONNECTED_CLOSE_MS } from "./ConnectClusterModal";

// Les services sont simulés : la page ne doit que combiner droits, données et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/clusters.service", () => ({
  createRegistration: vi.fn(),
  getClusters: vi.fn(),
}));
vi.mock("@/services/setup.service", () => ({
  getSetupStatus: vi.fn(),
}));
vi.mock("@/services/settings.service", () => ({
  getActivityRetention: vi.fn(),
  updateActivityRetention: vi.fn(),
}));

// Instant de référence fixe : les durées relatives ne dépendent pas de l'heure réelle.
const NOW = new Date("2026-12-16T12:00:00Z");

// Un cluster connecté avec deux nœuds, pour le tableau et le détail.
const DEV_1: Cluster = {
  id: "c1",
  name: "dev-1",
  environment: "dev",
  status: "connected",
  lastSeen: "2026-12-16T11:59:48Z",
  kubeVersion: "1.31",
  nodes: [
    { name: "node-1", ready: true },
    { name: "node-2", ready: false },
  ],
};

// Un second cluster, qui apparaît après la connexion de l'agent.
const DEV_2: Cluster = {
  id: "c2",
  name: "dev-2",
  environment: "dev",
  status: "connected",
  lastSeen: "2026-12-16T11:59:59Z",
  kubeVersion: "1.31",
  nodes: [{ name: "node-1", ready: true }],
};

// Faux serveur : la liste des clusters et l'état « connecté » suivent le même état simulé.
let backend: Cluster[] = [];

// Enregistrement renvoyé par la création : jeton valable `ttlMs`, commande contenant le jeton.
function issue(ttlMs: number, id: string): ClusterRegistration {
  return {
    registrationId: id,
    token: `jeton-${id}`,
    expiresAt: new Date(Date.now() + ttlMs),
    command: `devzonectl agent install --token jeton-${id}`,
  };
}

// Rendu de la page serveur (fonction asynchrone) dans le test.
async function renderPage() {
  render(await ConfigurationPage());
}

// Laisse passer le temps simulé et les promesses en attente.
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("ConfigurationPage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    backend = [];
    vi.mocked(getAccess).mockReset();
    vi.mocked(createRegistration).mockReset();
    vi.mocked(getClusters).mockReset();
    vi.mocked(getSetupStatus).mockReset();
    vi.mocked(getActivityRetention).mockReset();
    vi.mocked(updateActivityRetention).mockReset();
    vi.mocked(getActivityRetention).mockResolvedValue(7);
    vi.mocked(updateActivityRetention).mockResolvedValue(undefined);
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getClusters).mockImplementation(async () => [...backend]);
    vi.mocked(getSetupStatus).mockImplementation(async () => ({
      clusterConnected: backend.some(
        (cluster) => cluster.status === "connected",
      ),
    }));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("affiche l'accès refusé sans appeler l'API quand canSupervise est faux", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getClusters).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("affiche accès refusé si l'API refuse la liste des clusters", async () => {
    backend = [DEV_1];
    vi.mocked(getClusters).mockRejectedValue(new ForbiddenError());

    await renderPage();
    await advance(0);

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
  });

  it("affiche le tableau des clusters avec leur état et leur durée de contact", async () => {
    backend = [DEV_1];

    await renderPage();
    await advance(0);

    const table = screen.getByRole("table", { name: "Clusters connectés" });
    expect(within(table).getByRole("button", { name: "dev-1" })).toBeDefined();
    expect(within(table).getByText("Connecté")).toBeDefined();
    expect(within(table).getByText("1 / 2")).toBeDefined();
    expect(within(table).getByText("il y a 12 s")).toBeDefined();
  });

  it("ouvre le détail d'un cluster au clic sur son nom", async () => {
    backend = [DEV_1];
    await renderPage();
    await advance(0);

    fireEvent.click(screen.getByRole("button", { name: "dev-1" }));

    const dialog = screen.getByRole("dialog", { name: "dev-1" });
    expect(within(dialog).getByText("c1")).toBeDefined();
    expect(within(dialog).getByText("node-1")).toBeDefined();
    expect(within(dialog).getByText("Non prêt")).toBeDefined();
  });

  it("rafraîchit la liste toutes les 10 secondes", async () => {
    await renderPage();
    await advance(0);
    expect(screen.getByText("Aucun cluster connecté")).toBeDefined();

    backend = [DEV_1];
    await advance(CLUSTERS_REFRESH_INTERVAL_MS);

    expect(screen.getByRole("button", { name: "dev-1" })).toBeDefined();
  });

  it("affiche l'état vide « Aucun cluster connecté » quand la liste est vide", async () => {
    await renderPage();
    await advance(0);

    expect(screen.getByText("Aucun cluster connecté")).toBeDefined();
  });

  it("connecte un cluster par la modale, puis rafraîchit le tableau", async () => {
    vi.mocked(createRegistration).mockImplementation(async () =>
      issue(60_000, "r1"),
    );
    await renderPage();
    await advance(0);
    expect(screen.getByText("Aucun cluster connecté")).toBeDefined();
    const getClustersCallsBefore = vi.mocked(getClusters).mock.calls.length;

    // Ouverture de la modale depuis le bouton de la section.
    fireEvent.click(
      screen.getByRole("button", { name: "Connecter un cluster" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Connecter un cluster" });
    expect(within(dialog).getByLabelText("Nom du cluster")).toBeDefined();

    // Formulaire : le nom est prérempli, la commande est générée et affichée une seule fois.
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Générer la commande" }),
      );
    });
    expect(createRegistration).toHaveBeenCalledWith({
      name: "devzone",
      environment: "dev",
    });
    expect(
      within(dialog).getByText("Ce jeton n'est affiché qu'une fois"),
    ).toBeDefined();
    expect(within(dialog).getByText(/--token jeton-r1/)).toBeDefined();

    // L'agent se connecte : l'attente détecte le cluster, la liste est rafraîchie, la modale se ferme.
    backend = [DEV_2];
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(screen.getByText("Cluster connecté")).toBeDefined();
    expect(
      screen.getByRole("dialog", { name: "Connecter un cluster" }).textContent,
    ).toContain("Le tableau des clusters se met à jour.");
    expect(vi.mocked(getClusters).mock.calls.length).toBeGreaterThan(
      getClustersCallsBefore,
    );

    await advance(CONNECTED_CLOSE_MS);
    expect(
      screen.queryByRole("dialog", { name: "Connecter un cluster" }),
    ).toBeNull();
    const table = screen.getByRole("table", { name: "Clusters connectés" });
    expect(within(table).getByRole("button", { name: "dev-2" })).toBeDefined();
    expect(screen.queryByText("Aucun cluster connecté")).toBeNull();
  });

  it("ferme la modale sans garder le jeton à la fermeture", async () => {
    vi.mocked(createRegistration).mockImplementation(async () =>
      issue(60_000, "r1"),
    );
    await renderPage();
    await advance(0);
    fireEvent.click(
      screen.getByRole("button", { name: "Connecter un cluster" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Connecter un cluster" });
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Générer la commande" }),
      );
    });
    expect(screen.getByText(/--token jeton-r1/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));

    expect(screen.queryByText(/jeton-r1/)).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the activity retention setting and saves a new value", async () => {
    await renderPage();
    await advance(0);

    const input = screen.getByLabelText(
      /Conserver les activités résolues/,
    ) as HTMLInputElement;
    expect(input.value).toBe("7");
    fireEvent.change(input, { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await advance(0);

    expect(updateActivityRetention).toHaveBeenCalledWith(30);
  });

  it("shows the activity setting read-only when the API forbids settings", async () => {
    vi.mocked(getActivityRetention).mockRejectedValue(new ForbiddenError());

    await renderPage();
    await advance(0);

    expect(screen.getByText(/Réservé aux administrateurs/)).toBeDefined();
    expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull();
  });

  it("shows the API validation message when saving is refused", async () => {
    vi.mocked(updateActivityRetention).mockRejectedValue(
      new ValidationError([
        { field: "activity.retentionDays", message: "nombre de jours attendu" },
      ]),
    );

    await renderPage();
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await advance(0);

    expect(screen.getByRole("alert").textContent).toContain(
      "nombre de jours attendu",
    );
  });
});
