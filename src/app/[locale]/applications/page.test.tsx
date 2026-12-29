import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout";
import type { HistoryRecord, SupervisedApp } from "@/models";
import { getAccess } from "@/services/access.service";
import { getApps } from "@/services/apps.service";
import { getClusters } from "@/services/clusters.service";
import { getHistory } from "@/services/history.service";
import ApplicationsPage from "./page";
import { t } from "@/i18n/testing";

// Les services sont simulés : la page ne doit que combiner droits, données et composants.
vi.mock("@/services/access.service", () => ({
  getAccess: vi.fn(),
}));
vi.mock("@/services/apps.service", () => ({
  getApps: vi.fn(),
}));
vi.mock("@/services/clusters.service", () => ({
  getClusters: vi.fn(),
}));
vi.mock("@/services/history.service", () => ({
  getHistory: vi.fn(),
}));

// Deux applications : une saine, une en erreur, pour tester le bandeau et le détail.
const apps: SupervisedApp[] = [
  {
    namespace: "web",
    name: "front",
    kind: "Deployment",
    healthy: true,
    reason: "",
    since: new Date("2026-12-16T10:00:00Z"),
    repairsLastHour: 0,
  },
  {
    namespace: "data",
    name: "base",
    kind: "StatefulSet",
    healthy: false,
    reason: "crashloop",
    since: new Date("2026-12-16T10:30:00Z"),
    repairsLastHour: 2,
  },
];

// Historique de test : une réparation pour l'application en erreur.
const history: HistoryRecord[] = [
  {
    time: new Date("2026-12-16T10:31:00Z"),
    namespace: "data",
    name: "base",
    kind: "StatefulSet",
    action: "restart",
    reason: "crashloop",
    result: "ok",
    dryRun: false,
  },
];

// Rendu de la page dans la coque, comme dans l'application réelle.
// Pourquoi async : la page serveur est une fonction asynchrone qui renvoie son contenu.
async function renderApplications() {
  const content = await ApplicationsPage({
    params: Promise.resolve({ locale: "fr" }),
  });
  return render(
    <AppShell
      platform={{ level: "critical", unhealthyCount: 1, total: 2 }}
      rights={{ canPortal: false, canSupervise: true }}
      currentPath="/applications"
      defaultQuery=""
      collapsed={false}
      onToggleCollapsed={() => undefined}
      mobileNavOpen={false}
      onMobileNavChange={() => undefined}
      breadcrumbs={[
        { label: t("nav.home"), href: "/" },
        { label: t("nav.applications") },
      ]}
    >
      {content}
    </AppShell>,
  );
}

describe("ApplicationsPage", () => {
  beforeEach(() => {
    vi.mocked(getAccess).mockReset();
    vi.mocked(getApps).mockReset();
    vi.mocked(getHistory).mockReset();
    vi.mocked(getClusters).mockReset().mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows access denied without calling the API when canSupervise is false", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: true,
      canSupervise: false,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(
      await ApplicationsPage({ params: Promise.resolve({ locale: "fr" }) }),
    );

    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
    expect(getApps).not.toHaveBeenCalled();
    expect(getHistory).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the table, the error banner and the title when the right is granted", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApps).mockResolvedValue(apps);
    vi.mocked(getHistory).mockResolvedValue(history);

    await renderApplications();

    const main = screen.getByRole("main");
    expect(
      await within(main).findByRole("table", {
        name: t("apps.caption"),
      }),
    ).toBeDefined();
    expect(
      within(main).getByRole("heading", {
        name: t("nav.applications"),
        level: 1,
      }),
    ).toBeDefined();
    expect(screen.getByRole("alert").textContent).toContain(
      t("apps.failingTitle"),
    );
  });

  it("opens an application detail on click and shows its repairs", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApps).mockResolvedValue(apps);
    vi.mocked(getHistory).mockResolvedValue(history);
    await renderApplications();

    fireEvent.click(await screen.findByRole("button", { name: "base" }));

    const dialog = await screen.findByRole("dialog", { name: "data/base" });
    expect(
      within(dialog).getByText(t("apps.drawer.recentRepairs")),
    ).toBeDefined();
    expect(
      within(dialog).getByText(
        t("apps.drawer.repairLine", {
          action: "restart",
          dryRun: "",
          result: "ok",
        }),
      ),
    ).toBeDefined();
  });

  it("says why nothing can be installed when no agent is connected", async () => {
    vi.mocked(getAccess).mockResolvedValue({
      canPortal: false,
      canSupervise: true,
    });
    vi.mocked(getApps).mockResolvedValue(apps);
    vi.mocked(getHistory).mockResolvedValue(history);

    await renderApplications();

    const offers = await screen.findByRole("region", {
      name: t("offers.title"),
    });
    expect(within(offers).getByText(t("offers.offline"))).toBeDefined();
    expect(
      within(offers)
        .getByRole("link", { name: t("offers.configure") })
        .getAttribute("href"),
    ).toBe("/configuration");
  });
});
