import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  HistoryRecord,
  MetricsResponse,
  PlatformEventRecord,
  SupervisedApp,
} from "@/models";
import { getAccess } from "@/services/access.service";
import { getApp, getApps } from "@/services/apps.service";
import { getEvents, openEventStream } from "@/services/events.service";
import { getHistory } from "@/services/history.service";
import { getMetrics } from "@/services/metrics.service";
import AppDetailPage from "./page";

// Pourquoi notFound simulé : il lève une erreur comme en production, que le test peut attraper et vérifier.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

// Pourquoi client serveur simulé : il n'existe pas hors d'une requête Next (next/headers).
vi.mock("@/services/http/server", () => ({
  createServerApiClient: vi.fn(async () => ({ get: vi.fn() })),
}));

// Les services réseau sont simulés, les fonctions pures (filtres, recherche) restent réelles.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/apps.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/apps.service")>()),
  getApps: vi.fn(),
  getApp: vi.fn(),
}));
vi.mock("@/services/history.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/history.service")>()),
  getHistory: vi.fn(),
}));
vi.mock("@/services/metrics.service", () => ({
  getMetrics: vi.fn(),
}));
vi.mock("@/services/events.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/events.service")>()),
  getEvents: vi.fn(),
  openEventStream: vi.fn(),
}));

// Application de test : en erreur, pour que la raison et le compteur soient visibles dans la vue Vue.
const APP: SupervisedApp = {
  namespace: "shop",
  name: "api",
  kind: "Deployment",
  healthy: false,
  reason: "CrashLoopBackOff",
  since: new Date("2026-12-16T10:00:00Z"),
  repairsLastHour: 2,
};

// Paramètres de route, tels que Next 16 les fournit (Promise).
const PARAMS = Promise.resolve({ namespace: "shop", name: "api" });

// Réponse de métriques d'une application : une série, pour vérifier la courbe de cette application seule.
const APP_METRICS: MetricsResponse = {
  metric: "cpu",
  unit: "millicores",
  series: [
    {
      labels: { scope: "app", name: "shop/api" },
      points: [
        [1767229200, 120],
        [1767229230, 180],
      ],
    },
  ],
};

// Événement de la plateforme, avec son sujet (namespace/nom pour une application).
function event(
  id: string,
  subject: string,
  message: string,
): PlatformEventRecord {
  return {
    id,
    time: new Date("2026-12-16T10:00:00Z"),
    source: "sentinel",
    kind: "app_unhealthy",
    severity: "critical",
    subject,
    message,
  };
}

// Réparation de l'historique, pour une application donnée.
function repair(
  namespace: string,
  name: string,
  reason: string,
): HistoryRecord {
  return {
    time: new Date("2026-12-16T10:05:00Z"),
    namespace,
    name,
    kind: "Deployment",
    action: "restart",
    reason,
    result: "ok",
    dryRun: false,
  };
}

// Rend la page serveur puis attend la vue chargée (onglets visibles), comme le navigateur le fait après l'API.
// Pourquoi attendre : la vue affiche un chargement tant que la liste des applications n'est pas reçue.
async function renderPage(): Promise<void> {
  render(await AppDetailPage({ params: PARAMS }));
  await screen.findByRole("tab", { name: "Vue" });
}

describe("AppDetailPage", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getApp).mockReset();
    vi.mocked(getApps).mockReset();
    vi.mocked(getHistory).mockReset();
    vi.mocked(getMetrics).mockReset();
    vi.mocked(getEvents).mockReset();
    vi.mocked(openEventStream).mockReset();
    vi.mocked(openEventStream).mockReturnValue(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("affiche l'accès refusé sans aucun appel aux données quand canSupervise est faux", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(await AppDetailPage({ params: PARAMS }));

    expect(
      screen.getByRole("heading", { name: "Accès refusé", level: 1 }),
    ).toBeDefined();
    expect(getApp).not.toHaveBeenCalled();
    expect(getApps).not.toHaveBeenCalled();
    expect(getHistory).not.toHaveBeenCalled();
    expect(getMetrics).not.toHaveBeenCalled();
    expect(getEvents).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renvoie une 404 quand l'application est inconnue", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApp).mockResolvedValue(undefined);

    await expect(AppDetailPage({ params: PARAMS })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(getApp).toHaveBeenCalledWith("shop", "api", expect.anything());
  });

  it("affiche l'en-tête, le fil d'Ariane et l'onglet Vue par défaut", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApp).mockResolvedValue(APP);
    vi.mocked(getApps).mockResolvedValue([APP]);
    vi.mocked(getHistory).mockResolvedValue([]);
    vi.mocked(getEvents).mockResolvedValue([]);

    await renderPage();

    expect(
      screen.getByRole("heading", { name: "api", level: 1 }),
    ).toBeDefined();
    expect(screen.getByText("Espace de noms : shop")).toBeDefined();
    // Pourquoi getAll : l'état apparaît dans la pastille de l'en-tête et dans les faits de la vue Vue.
    expect(screen.getAllByText("En erreur").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("navigation", { name: "Fil d'Ariane" }),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Applications" }).getAttribute("href"),
    ).toBe("/applications");
    expect(
      screen.getByRole("tab", { name: "Vue", selected: true }),
    ).toBeDefined();
    expect(await screen.findByText("CrashLoopBackOff")).toBeDefined();
  });

  it("affiche les courbes de cette application seule dans l'onglet Ressources", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApp).mockResolvedValue(APP);
    vi.mocked(getApps).mockResolvedValue([APP]);
    vi.mocked(getHistory).mockResolvedValue([]);
    vi.mocked(getMetrics).mockResolvedValue(APP_METRICS);
    vi.mocked(getEvents).mockResolvedValue([]);

    await renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Ressources" }));

    expect(
      await screen.findByRole("img", { name: /Processeur, 1 h/ }),
    ).toBeDefined();
    expect(getMetrics).toHaveBeenCalledWith(
      expect.objectContaining({
        metric: "cpu",
        scope: "app",
        name: "shop/api",
        range: "1h",
      }),
    );
  });

  it("n'affiche dans l'onglet Événements que ceux dont le sujet est cette application", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApp).mockResolvedValue(APP);
    vi.mocked(getApps).mockResolvedValue([APP]);
    vi.mocked(getHistory).mockResolvedValue([]);
    vi.mocked(getEvents).mockResolvedValue([
      event("2", "shop/api", "Deployment en erreur : CrashLoopBackOff"),
      event("1", "node-1", "Nœud saturé"),
    ]);

    await renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Événements" }));

    expect(
      await screen.findByText("Deployment en erreur : CrashLoopBackOff"),
    ).toBeDefined();
    expect(screen.queryByText("Nœud saturé")).toBeNull();
  });

  it("n'affiche dans l'onglet Réparations que celles de cette application", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApp).mockResolvedValue(APP);
    vi.mocked(getApps).mockResolvedValue([APP]);
    vi.mocked(getHistory).mockResolvedValue([
      repair("shop", "api", "Redémarrage du pod"),
      repair("web", "front", "Autre réparation"),
    ]);
    vi.mocked(getEvents).mockResolvedValue([]);

    await renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Réparations" }));

    expect(await screen.findByText("Redémarrage du pod")).toBeDefined();
    expect(screen.queryByText("Autre réparation")).toBeNull();
  });

  it("affiche « Application introuvable » si elle disparaît après le chargement initial", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApp).mockResolvedValue(APP);
    vi.mocked(getApps).mockResolvedValue([]);
    vi.mocked(getHistory).mockResolvedValue([]);
    vi.mocked(getEvents).mockResolvedValue([]);

    render(await AppDetailPage({ params: PARAMS }));

    expect(await screen.findByText("Application introuvable")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Retour aux applications" }),
    ).toBeDefined();
  });
});
