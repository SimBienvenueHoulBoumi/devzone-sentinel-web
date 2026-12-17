import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MetricSeries } from "@/models";
import { TopApps } from "./TopApps";

function series(name: string, points: [number, number][]): MetricSeries {
  return { labels: { scope: "app", name }, points };
}

describe("TopApps", () => {
  afterEach(() => {
    cleanup();
  });

  it("affiche un tableau : application, namespace, CPU, mémoire", () => {
    const cpu: MetricSeries[] = [series("shop/front", [[1767229200, 250]])];
    const memory: MetricSeries[] = [
      series("shop/front", [[1767229200, 1024 * 1024 * 512]]),
    ];

    render(
      <TopApps
        cpuSeries={cpu}
        memorySeries={memory}
        cpuUnit="millicores"
        memoryUnit="bytes"
      />,
    );

    expect(screen.getByText("front")).toBeDefined();
    expect(screen.getByText("shop")).toBeDefined();
    expect(screen.getByText("250 m")).toBeDefined();
    expect(screen.getByText("512 Mio")).toBeDefined();
  });

  it("lie le nom de l'application à sa page de détail", () => {
    const cpu: MetricSeries[] = [series("shop/front", [[1767229200, 250]])];
    const memory: MetricSeries[] = [];

    render(
      <TopApps
        cpuSeries={cpu}
        memorySeries={memory}
        cpuUnit="millicores"
        memoryUnit="bytes"
      />,
    );

    const link = screen.getByRole("link", { name: "front" });
    expect(link).toBeDefined();
    expect(link.getAttribute("href")).toBe("/applications/shop/front");
  });

  it("trie par CPU décroissant", () => {
    const cpu: MetricSeries[] = [
      series("app/a", [[1767229200, 100]]),
      series("app/b", [[1767229200, 300]]),
      series("app/c", [[1767229200, 200]]),
    ];
    const memory: MetricSeries[] = [];

    render(
      <TopApps
        cpuSeries={cpu}
        memorySeries={memory}
        cpuUnit="millicores"
        memoryUnit="bytes"
      />,
    );

    const links = screen.getAllByRole("link", { name: /^[a-c]$/ });
    expect(links.map((link) => link.textContent)).toEqual(["b", "c", "a"]);
  });

  it("affiche un état vide quand aucune application n'est mesurée", () => {
    render(
      <TopApps
        cpuSeries={[]}
        memorySeries={[]}
        cpuUnit="millicores"
        memoryUnit="bytes"
      />,
    );

    expect(screen.getByText("Aucune application mesurée")).toBeDefined();
  });
});
