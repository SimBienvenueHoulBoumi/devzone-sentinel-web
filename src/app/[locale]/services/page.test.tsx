import catalog from "../../../../e2e/mock-api/catalog.json";
import type { BaseModule } from "@/models";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout";
import { ForbiddenError } from "@/services/http";
import { getBaseServices } from "@/services/base-services.service";
import { getLinkGroups } from "@/services/links.service";
import ServicesPage from "./page";
import { t } from "@/i18n/testing";

// Les services sont simulés : la page ne doit que combiner services et composants.
vi.mock("@/services/links.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/links.service")>();
  return {
    ...actual,
    getLinkGroups: vi.fn(),
  };
});

vi.mock("@/services/base-services.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/base-services.service")>();
  return { ...actual, getBaseServices: vi.fn() };
});

// Liens de test partagés par les scénarios de la page Services.
const groups = [
  {
    name: "Outils",
    links: [
      {
        name: "Grafana",
        description: "Metrics",
        group: "Outils",
        url: "https://grafana.example.com",
      },
    ],
  },
];

// Rendu de la page Services à l'intérieur de la coque, comme dans l'application réelle.
async function renderServices(query = "") {
  const content = await ServicesPage({
    params: Promise.resolve({ locale: "fr" }),
    searchParams: Promise.resolve({ q: query }),
  });
  return render(
    <AppShell
      platform={{ level: "healthy", unhealthyCount: 0, total: 2 }}
      rights={{ canPortal: true, canSupervise: false }}
      currentPath="/services"
      defaultQuery={query}
      mobileNavOpen={false}
      onMobileNavChange={() => undefined}
      breadcrumbs={[
        { label: t("nav.home"), href: "/" },
        { label: t("nav.services") },
      ]}
    >
      {content}
    </AppShell>,
  );
}

// The catalog, as the agent sends it.
const described = (name: string) =>
  catalog.find((entry) => entry.name === name) as BaseModule;

describe("ServicesPage", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.mocked(getLinkGroups).mockReset();
    vi.mocked(getBaseServices).mockReset().mockResolvedValue([]);
  });

  it("lists the base services of connected clusters after the links", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue(groups);
    vi.mocked(getBaseServices).mockResolvedValue([
      {
        clusterId: "c1",
        clusterName: "lab-1",
        module: "harbor",
        progress: "healthy",
        url: "https://harbor.example.org/",
        about: described("harbor"),
      },
      {
        clusterId: "c1",
        clusterName: "lab-1",
        module: "traefik",
        progress: "syncing",
        about: described("traefik"),
      },
      {
        clusterId: "c1",
        clusterName: "lab-1",
        module: "kyverno",
        progress: "degraded",
      },
    ]);

    await renderServices();

    const panel = screen.getByRole("heading", {
      name: t("services.base.title"),
    });
    // The services a member can open come first: most base modules have no interface.
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings.indexOf("Outils")).toBeGreaterThanOrEqual(0);
    expect(headings.indexOf("Outils")).toBeLessThan(
      headings.indexOf(panel.textContent),
    );
    // The public address wins over the internal one and opens in a new tab.
    const link = screen.getByRole("link", {
      name: `https://harbor.example.org/ ${t("common.newTab")}`,
    });
    expect(link.getAttribute("href")).toBe("https://harbor.example.org/");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.queryByText("http://harbor.harbor.svc")).toBeNull();
    expect(screen.getByText("http://traefik.traefik.svc")).toBeDefined();
    expect(screen.getByText(t("services.base.noEntry"))).toBeDefined();
    // Every module shows its state, the same badge as the cluster drawer.
    expect(screen.getByText(t("base.progress.healthy"))).toBeDefined();
    expect(screen.getByText(t("base.progress.syncing"))).toBeDefined();
    expect(screen.getByText(t("base.progress.degraded"))).toBeDefined();
    expect(
      screen.getAllByText(t("services.base.cluster", { name: "lab-1" })),
    ).toHaveLength(3);
  });

  it("keeps the links when the base services fail", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue(groups);
    vi.mocked(getBaseServices).mockRejectedValue(new Error("down"));

    await renderServices();

    expect(screen.queryByText(t("services.base.title"))).toBeNull();
    expect(screen.getByText("Grafana")).toBeDefined();
  });

  it("shows the services in the shell with one panel per group", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue(groups);

    await renderServices();

    expect(screen.getByRole("banner")).toBeDefined();
    expect(
      screen.getByRole("navigation", { name: t("nav.main") }),
    ).toBeDefined();
    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("heading", { name: t("nav.services"), level: 1 }),
    ).toBeDefined();
    expect(within(main).getByRole("region", { name: "Outils" })).toBeDefined();
    expect(within(main).getByRole("link", { name: /Grafana/ })).toBeDefined();
  });

  it("filters the services with the top bar search", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue([
      ...groups,
      {
        name: "Code",
        links: [
          {
            name: "Gitea",
            description: "Repositories",
            group: "Code",
            url: "https://git.example.com",
          },
        ],
      },
    ]);

    await renderServices("gitea");

    expect(screen.queryByRole("link", { name: /Grafana/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Gitea/ })).toBeDefined();
  });

  it("shows an explicit empty state when the search finds nothing", async () => {
    vi.mocked(getLinkGroups).mockResolvedValue(groups);

    await renderServices("zzz");

    expect(screen.getByText(t("services.noMatch"))).toBeDefined();
    expect(
      screen.getByRole("link", { name: t("services.clearSearch") }),
    ).toBeDefined();
  });

  it("shows access denied when the API answers 403", async () => {
    vi.mocked(getLinkGroups).mockRejectedValue(new ForbiddenError());

    await renderServices();

    expect(
      screen.getByRole("heading", { name: t("common.accessDenied"), level: 1 }),
    ).toBeDefined();
  });

  it("shows a critical alert for any other failure", async () => {
    vi.mocked(getLinkGroups).mockRejectedValue(new Error("boom"));

    await renderServices();

    expect(screen.getByRole("alert").textContent).toContain(
      t("services.unavailable"),
    );
    expect(
      screen.getByRole("heading", { name: t("nav.services"), level: 1 }),
    ).toBeDefined();
  });
});
