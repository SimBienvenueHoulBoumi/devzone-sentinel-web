import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { t } from "@/i18n/testing";
import type { Link } from "@/models";
import { LinkGroup } from "./LinkGroup";

const links: Link[] = [
  {
    name: "Grafana",
    description: "Metrics",
    group: "Outils",
    url: "https://grafana.example.com",
  },
  {
    name: "Gitea",
    description: "Code",
    group: "Outils",
    url: "https://git.example.com",
  },
];

describe("LinkGroup", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the group title and one link per service", () => {
    render(<LinkGroup name="Outils" links={links} />);

    expect(
      screen.getByRole("heading", { name: "Outils", level: 2 }),
    ).toBeDefined();
    const grafana = screen.getByRole("link", { name: /Grafana/ });
    expect(grafana.getAttribute("href")).toBe("https://grafana.example.com");
    expect(grafana.getAttribute("target")).toBe("_blank");
    expect(within(screen.getByRole("list")).getAllByRole("link")).toHaveLength(
      2,
    );
  });

  it("shows a service the user cannot open, without a link", () => {
    render(
      <LinkGroup name="Outils" links={[{ ...links[0], allowed: false }]} />,
    );

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("article").textContent).toContain("Grafana");
    expect(screen.getByRole("article").textContent).toContain(
      t("services.denied"),
    );
  });

  it("announces in its accessible name that the link opens a new tab", () => {
    render(<LinkGroup name="Outils" links={links.slice(0, 1)} />);

    expect(
      screen.getByRole("link", {
        name: "Grafana (s'ouvre dans un nouvel onglet)",
      }),
    ).toBeDefined();
  });
});
