import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MetricSeries } from "@/models";
import { TopApps } from "./TopApps";
import { t } from "@/i18n/testing";

function series(name: string, points: [number, number][]): MetricSeries {
  return { labels: { scope: "app", name }, points };
}

describe("TopApps", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows a table: application, namespace, CPU, memory", () => {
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

  it("links the application name to its detail page", () => {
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

  it("sorts by CPU, highest first", () => {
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

  it("shows an empty state when no application is measured", () => {
    render(
      <TopApps
        cpuSeries={[]}
        memorySeries={[]}
        cpuUnit="millicores"
        memoryUnit="bytes"
      />,
    );

    expect(screen.getByText(t("topApps.none"))).toBeDefined();
  });
});
