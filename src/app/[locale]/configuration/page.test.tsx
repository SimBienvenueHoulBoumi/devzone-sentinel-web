import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUDIT_POLL_INTERVAL_MS, REGISTRATION_POLL_INTERVAL_MS } from "@/hooks";
import type { Cluster, ClusterAudit, ClusterRegistration } from "@/models";
import { getAccess } from "@/services/access.service";
import { getClusterAudit, requestClusterAudit } from "@/services/audit.service";
import { createRegistration, getClusters } from "@/services/clusters.service";
import {
  ApiError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/services/http";
import { getSetupStatus } from "@/services/setup.service";
import {
  getActivityRetention,
  updateActivityRetention,
} from "@/services/settings.service";
import ConfigurationPage from "./page";
import { CLUSTERS_REFRESH_INTERVAL_MS } from "./ConfigurationView";
import { CONNECTED_CLOSE_MS } from "./ConnectClusterModal";
import { t, textPattern } from "@/i18n/testing";

// The page opens the connection of a cluster from its address. The router keeps its identity, as in Next.
const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));

// Les services sont simulés : la page ne doit que combiner droits, données et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/audit.service", () => ({
  getClusterAudit: vi.fn(),
  requestClusterAudit: vi.fn(),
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

// Un second cluster, qui apparaît après la connexion de l'agent, sous le nom prérempli de la modale (#95).
const DEV_2: Cluster = {
  id: "c2",
  name: "devzone",
  environment: "dev",
  status: "connected",
  lastSeen: "2026-12-16T11:59:59Z",
  kubeVersion: "1.31",
  nodes: [{ name: "node-1", ready: true }],
};

// Previous audit before a fresh request, with two findings.
const AUDIT_OLD: ClusterAudit = {
  clusterId: "c1",
  generatedAt: new Date("2026-12-16T11:00:00Z"),
  checks: [
    {
      id: "image-without-tag",
      ok: false,
      findings: [
        {
          namespace: "devzone-apps",
          kind: "Pod",
          name: "api-1",
          container: "api",
          message: 'image "nginx" has no tag',
        },
      ],
    },
    { id: "container-root", ok: true, findings: [] },
    {
      id: "missing-resource-limits",
      ok: false,
      findings: [
        {
          namespace: "devzone-apps",
          kind: "Pod",
          name: "api-1",
          container: "api",
          message: "resource limits missing (cpu and/or memory)",
        },
      ],
    },
    { id: "ingress-without-tls", ok: true, findings: [] },
  ],
};

// Fresh report after the agent response: every check is OK.
const AUDIT_FRESH: ClusterAudit = {
  ...AUDIT_OLD,
  generatedAt: new Date("2026-12-16T11:59:55Z"),
  checks: AUDIT_OLD.checks.map((check) => ({
    ...check,
    ok: true,
    findings: [],
  })),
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
  render(
    await ConfigurationPage({ params: Promise.resolve({ locale: "fr" }) }),
  );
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
    vi.mocked(getClusterAudit).mockReset();
    vi.mocked(requestClusterAudit).mockReset();
    vi.mocked(createRegistration).mockReset();
    vi.mocked(getClusters).mockReset();
    vi.mocked(getClusterAudit).mockResolvedValue(AUDIT_OLD);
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
      baseReady: true,
    }));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows access denied without calling the API when canSupervise is false", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderPage();

    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
    expect(getClusters).not.toHaveBeenCalled();
    expect(getClusterAudit).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("shows access denied if the API refuses the cluster list", async () => {
    backend = [DEV_1];
    vi.mocked(getClusters).mockRejectedValue(new ForbiddenError());

    await renderPage();
    await advance(0);

    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
  });

  it("shows the clusters table with their state and contact time", async () => {
    backend = [DEV_1];

    await renderPage();
    await advance(0);

    const table = screen.getByRole("table", { name: t("clusters.caption") });
    expect(within(table).getByRole("button", { name: "dev-1" })).toBeDefined();
    expect(
      within(table).getByText(t("clusters.status.connected")),
    ).toBeDefined();
    expect(within(table).getByText("1 / 2")).toBeDefined();
    expect(within(table).getByText("il y a 12 s")).toBeDefined();
  });

  it("opens a cluster detail on a click on its name", async () => {
    backend = [DEV_1];
    await renderPage();
    await advance(0);

    fireEvent.click(screen.getByRole("button", { name: "dev-1" }));

    const dialog = screen.getByRole("dialog", { name: "dev-1" });
    expect(within(dialog).getByText("c1")).toBeDefined();
    expect(within(dialog).getByText("node-1")).toBeDefined();
    expect(within(dialog).getByText(t("clusters.notReady"))).toBeDefined();
  });

  it("refreshes the list every 10 seconds", async () => {
    await renderPage();
    await advance(0);
    expect(screen.getByText(t("clusters.none"))).toBeDefined();

    backend = [DEV_1];
    await advance(CLUSTERS_REFRESH_INTERVAL_MS);

    expect(screen.getByRole("button", { name: "dev-1" })).toBeDefined();
  });

  it("shows the no connected cluster empty state when the list is empty", async () => {
    await renderPage();
    await advance(0);

    expect(screen.getByText(t("clusters.none"))).toBeDefined();
  });

  it("connects a cluster through the dialog, then refreshes the table", async () => {
    vi.mocked(createRegistration).mockImplementation(async () =>
      issue(60_000, "r1"),
    );
    await renderPage();
    await advance(0);
    expect(screen.getByText(t("clusters.none"))).toBeDefined();
    const getClustersCallsBefore = vi.mocked(getClusters).mock.calls.length;

    // Ouverture de la modale depuis le bouton de la section.
    fireEvent.click(
      screen.getByRole("button", { name: t("clusters.connect") }),
    );
    const dialog = screen.getByRole("dialog", { name: t("clusters.connect") });
    expect(within(dialog).getByLabelText(t("setup.name"))).toBeDefined();

    // Formulaire : le nom est prérempli, la commande est générée et affichée une seule fois.
    fireEvent.change(within(dialog).getByLabelText(t("setup.repoUrl")), {
      target: { value: "https://github.com/team/config.git" },
    });
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole("button", { name: t("setup.generate") }),
      );
    });
    expect(createRegistration).toHaveBeenCalledWith({
      name: "devzone",
      environment: "dev",
      configRepo: {
        url: "https://github.com/team/config.git",
        branch: "",
        path: "",
      },
    });
    expect(within(dialog).getByText(t("setup.tokenOnce"))).toBeDefined();
    expect(within(dialog).getByText(/--token jeton-r1/)).toBeDefined();

    // L'agent se connecte : l'attente détecte le cluster, la liste est rafraîchie, la modale se ferme.
    backend = [DEV_2];
    await advance(REGISTRATION_POLL_INTERVAL_MS);
    expect(screen.getByText(t("setup.connected"))).toBeDefined();
    expect(
      screen.getByRole("dialog", { name: t("clusters.connect") }).textContent,
    ).toContain(t("configuration.tableUpdating"));
    expect(vi.mocked(getClusters).mock.calls.length).toBeGreaterThan(
      getClustersCallsBefore,
    );

    await advance(CONNECTED_CLOSE_MS);
    expect(
      screen.queryByRole("dialog", { name: t("clusters.connect") }),
    ).toBeNull();
    const table = screen.getByRole("table", { name: t("clusters.caption") });
    expect(
      within(table).getByRole("button", { name: "devzone" }),
    ).toBeDefined();
    expect(screen.queryByText(t("clusters.none"))).toBeNull();
  });

  it("closes the dialog without keeping the token", async () => {
    vi.mocked(createRegistration).mockImplementation(async () =>
      issue(60_000, "r1"),
    );
    await renderPage();
    await advance(0);
    fireEvent.click(
      screen.getByRole("button", { name: t("clusters.connect") }),
    );
    const dialog = screen.getByRole("dialog", { name: t("clusters.connect") });
    fireEvent.change(within(dialog).getByLabelText(t("setup.repoUrl")), {
      target: { value: "https://github.com/team/config.git" },
    });
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole("button", { name: t("setup.generate") }),
      );
    });
    expect(screen.getByText(/--token jeton-r1/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: t("common.close") }));

    expect(screen.queryByText(/jeton-r1/)).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the activity retention setting and saves a new value", async () => {
    await renderPage();
    await advance(0);

    const input = screen.getByLabelText(t("settings.days")) as HTMLInputElement;
    expect(input.value).toBe("7");
    fireEvent.change(input, { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: t("settings.save") }));
    await advance(0);

    expect(updateActivityRetention).toHaveBeenCalledWith(30);
  });

  it("shows the activity setting read-only when the API forbids settings", async () => {
    vi.mocked(getActivityRetention).mockRejectedValue(new ForbiddenError());

    await renderPage();
    await advance(0);

    expect(screen.getByText(textPattern("settings.adminOnly"))).toBeDefined();
    expect(
      screen.queryByRole("button", { name: t("settings.save") }),
    ).toBeNull();
  });

  it("shows a translated message, not the API text, when saving is refused", async () => {
    vi.mocked(updateActivityRetention).mockRejectedValue(
      new ValidationError([
        { field: "activity.retentionDays", message: "nombre de jours attendu" },
      ]),
    );

    await renderPage();
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: t("settings.save") }));
    await advance(0);

    expect(screen.getByRole("alert").textContent).toBe(t("settings.rejected"));
  });

  it("shows the open cluster latest audit with its four checks", async () => {
    backend = [DEV_1];
    await renderPage();
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: "dev-1" }));
    await advance(0);

    expect(getClusterAudit).toHaveBeenCalledWith("c1");
    const dialog = screen.getByRole("dialog", { name: "dev-1" });
    expect(
      within(dialog).getByRole("heading", { name: t("audit.title") }),
    ).toBeDefined();
    expect(
      within(dialog).getByText(t("audit.checks.image-without-tag")),
    ).toBeDefined();
    expect(
      within(dialog).getByText(t("audit.checks.container-root")),
    ).toBeDefined();
    expect(
      within(dialog).getByText(t("audit.checks.missing-resource-limits")),
    ).toBeDefined();
    expect(
      within(dialog).getByText(t("audit.checks.ingress-without-tls")),
    ).toBeDefined();
    expect(within(dialog).getByText('image "nginx" has no tag')).toBeDefined();
    expect(within(dialog).getAllByText(t("audit.alert"))).toHaveLength(2);
  });

  it("shows the no audit empty state on 404", async () => {
    backend = [DEV_1];
    vi.mocked(getClusterAudit).mockRejectedValue(new NotFoundError());
    await renderPage();
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: "dev-1" }));
    await advance(0);

    const dialog = screen.getByRole("dialog", { name: "dev-1" });
    expect(within(dialog).getByText(t("audit.none"))).toBeDefined();
  });

  it("launches an audit and reloads the report when ready", async () => {
    backend = [DEV_1];
    vi.mocked(getClusterAudit)
      .mockResolvedValueOnce(AUDIT_OLD)
      .mockResolvedValueOnce(AUDIT_OLD)
      .mockResolvedValueOnce(AUDIT_FRESH);
    vi.mocked(requestClusterAudit).mockResolvedValue({
      instructionId: "instruction-1",
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    await renderPage();
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: "dev-1" }));
    await advance(0);
    const dialog = screen.getByRole("dialog", { name: "dev-1" });

    fireEvent.click(
      within(dialog).getByRole("button", { name: t("audit.launch") }),
    );
    await advance(0);

    expect(requestClusterAudit).toHaveBeenCalledWith("c1");
    expect(within(dialog).getByText(t("audit.waiting"))).toBeDefined();

    await advance(AUDIT_POLL_INTERVAL_MS);
    expect(within(dialog).getAllByText(t("audit.alert"))).toHaveLength(2);

    await advance(AUDIT_POLL_INTERVAL_MS);
    expect(within(dialog).queryByText(t("audit.alert"))).toBeNull();
    expect(within(dialog).getAllByText(t("audit.ok"))).toHaveLength(4);
    expect(within(dialog).queryByText(t("audit.waiting"))).toBeNull();
  });

  it("shows a message when the cluster is unreachable on launch", async () => {
    backend = [DEV_1];
    vi.mocked(requestClusterAudit).mockRejectedValue(
      new ApiError(503, "unavailable"),
    );
    await renderPage();
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: "dev-1" }));
    await advance(0);
    const dialog = screen.getByRole("dialog", { name: "dev-1" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: t("audit.launch") }),
    );
    await advance(0);

    expect(within(dialog).getByText(t("audit.notLaunched"))).toBeDefined();
    expect(within(dialog).getByText(/injoignable/)).toBeDefined();
  });

  it("disables launch for an unreachable cluster", async () => {
    backend = [{ ...DEV_1, status: "unreachable" }];
    await renderPage();
    await advance(0);
    fireEvent.click(screen.getByRole("button", { name: "dev-1" }));
    await advance(0);
    const dialog = screen.getByRole("dialog", { name: "dev-1" });

    expect(within(dialog).getByText(t("audit.unreachable"))).toBeDefined();
    expect(
      (
        within(dialog).getByRole("button", {
          name: t("audit.launch"),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
});
