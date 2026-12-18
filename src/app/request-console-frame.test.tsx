import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAccess } from "@/services/access.service";
import { ForbiddenError } from "@/services/http";
import { createServerApiClient } from "@/services/http/server";
import { getPlatformStatus } from "@/services/platform-status.service";
import { getSetupStatus } from "@/services/setup.service";
import { RequestConsoleFrame } from "./request-console-frame";

// Les lectures côté serveur sont simulées : la garde ne doit décider que sur clusterConnected.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/services/access.service", () => ({ getAccess: vi.fn() }));
vi.mock("@/services/platform-status.service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/services/platform-status.service")
  >()),
  getPlatformStatus: vi.fn(),
}));
vi.mock("@/services/setup.service", () => ({ getSetupStatus: vi.fn() }));
vi.mock("@/services/http/server", () => ({ createServerApiClient: vi.fn() }));

// Rendu de la mise en page de console pour un état donné de la garde et des droits.
async function renderFrame(connected: boolean, canSupervise: boolean) {
  vi.mocked(getAccess).mockResolvedValue({ canPortal: true, canSupervise });
  vi.mocked(getPlatformStatus).mockResolvedValue({
    level: "healthy",
    unhealthyCount: 0,
    total: 0,
  });
  vi.mocked(getSetupStatus).mockResolvedValue({ clusterConnected: connected });
  return render(
    await RequestConsoleFrame({ children: <p>Contenu protégé</p> }),
  );
}

describe("RequestConsoleFrame (garde du cluster)", () => {
  beforeEach(() => {
    vi.mocked(createServerApiClient).mockResolvedValue({
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
    });
    vi.mocked(getAccess).mockReset();
    vi.mocked(getPlatformStatus).mockReset();
    vi.mocked(getSetupStatus).mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("bloque la console sur l'écran de connexion quand aucun cluster n'est connecté", async () => {
    await renderFrame(false, true);

    expect(
      screen.getByRole("heading", {
        name: "Connecter votre cluster",
        level: 1,
      }),
    ).toBeDefined();
    expect(screen.queryByText("Contenu protégé")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("banner")).not.toBeNull();
  });

  it("laisse passer la console quand un cluster est connecté", async () => {
    await renderFrame(true, true);

    expect(screen.getByText("Contenu protégé")).toBeDefined();
    expect(
      screen.getByRole("navigation", { name: "Navigation principale" }),
    ).toBeDefined();
    expect(
      screen.queryByRole("heading", { name: "Connecter votre cluster" }),
    ).toBeNull();
  });

  it("n'affiche aux autres rôles que le message de configuration", async () => {
    await renderFrame(false, false);

    expect(
      screen.getByText(
        "La plateforme n'est connectée à aucun cluster. Un administrateur doit la configurer.",
      ),
    ).toBeDefined();
    expect(
      screen.queryByRole("button", { name: "Générer la commande" }),
    ).toBeNull();
    expect(screen.queryByText("Contenu protégé")).toBeNull();
  });

  it("ferme la console quand l'état du cluster ne peut pas être lu", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: true,
    });
    vi.mocked(getPlatformStatus).mockResolvedValue({
      level: "healthy",
      unhealthyCount: 0,
      total: 0,
    });
    vi.mocked(getSetupStatus).mockRejectedValue(new ForbiddenError());

    render(await RequestConsoleFrame({ children: <p>Contenu protégé</p> }));

    expect(
      screen.getByRole("heading", {
        name: "Connecter votre cluster",
        level: 1,
      }),
    ).toBeDefined();
    expect(screen.queryByText("Contenu protégé")).toBeNull();
    expect(consoleError).toHaveBeenCalled();
  });
});
