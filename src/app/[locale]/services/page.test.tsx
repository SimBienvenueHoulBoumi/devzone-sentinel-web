import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout";
import { ForbiddenError } from "@/services/http";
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
      collapsed={false}
      onToggleCollapsed={() => undefined}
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

describe("ServicesPage", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.mocked(getLinkGroups).mockReset();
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
