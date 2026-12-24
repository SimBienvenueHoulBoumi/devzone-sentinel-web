import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MetricSeries } from "@/models";
import {
  CHART_SIZE,
  MAX_LABELED_SERIES,
  computeDomain,
  projectPoint,
} from "./chart-geometry";
import { ResourceChart } from "./ResourceChart";
import {
  formatBytes,
  formatChartTime,
  formatMetricValue,
  formatSeriesLabel,
  gaugeLevel,
} from "./metrics-format";
import { t } from "@/i18n/testing";

// Info-bulle du survol : les graduations des axes portent aussi des heures et des pourcentages.
function tooltip(): HTMLElement {
  const element = document.querySelector<HTMLElement>('[aria-live="polite"]');
  if (!element) {
    throw new Error("info-bulle attendue");
  }
  return element;
}

// Instant de départ à la minute pile ; les points suivants sont espacés d'une minute (heures distinctes).
const T0 = 1767229200;

// Série de test : trois points pour un nœud, valeurs en pourcentage (dernière 30).
const SERIES: MetricSeries[] = [
  {
    labels: { scope: "node", name: "node-1" },
    points: [
      [T0, 40],
      [T0 + 60, 55],
      [T0 + 120, 30],
    ],
  },
];

// Deux séries sur les mêmes instants : dernières valeurs 30 % (node-a) et 70 % (node-b).
const TWO_SERIES: MetricSeries[] = [
  {
    labels: { scope: "node", name: "node-a" },
    points: [
      [T0, 10],
      [T0 + 60, 20],
      [T0 + 120, 30],
    ],
  },
  {
    labels: { scope: "node", name: "node-b" },
    points: [
      [T0, 50],
      [T0 + 60, 60],
      [T0 + 120, 70],
    ],
  },
];

// Rectangle de l'SVG simulé (jsdom ne calcule pas de mise en page) : 1 unité SVG = 1 pixel.
function mockSvgRect(svg: Element) {
  vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    right: CHART_SIZE.width,
    bottom: CHART_SIZE.height,
    width: CHART_SIZE.width,
    height: CHART_SIZE.height,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect);
}

describe("ResourceChart", () => {
  afterEach(() => {
    cleanup();
  });

  it("puts one label per series with its name and latest value", () => {
    const { container } = render(
      <ResourceChart
        title={t("appDetail.cpu")}
        unit="percent"
        series={TWO_SERIES}
        periodLabel={t("resources.periods.1h")}
      />,
    );

    expect(screen.getByText("node-a · 30 %")).toBeDefined();
    expect(screen.getByText("node-b · 70 %")).toBeDefined();
    expect(container.querySelectorAll("[data-series-label]")).toHaveLength(2);
    expect(screen.getByRole("img", { name: "Processeur, 1 h" })).toBeDefined();
  });

  it("no longer shows a legend under the chart", () => {
    const { container } = render(
      <ResourceChart
        title={t("appDetail.cpu")}
        unit="percent"
        series={TWO_SERIES}
        periodLabel={t("resources.periods.1h")}
      />,
    );

    expect(container.querySelector("ul")).toBeNull();
    expect(container.querySelector("li")).toBeNull();
  });

  it("limits the labels to the 8 series with the highest latest value", () => {
    const many: MetricSeries[] = Array.from({ length: 10 }, (_, index) => ({
      labels: { scope: "node", name: `s${index}` },
      points: [[T0, index * 5]] as [number, number][],
    }));

    const { container } = render(
      <ResourceChart
        title={t("appDetail.cpu")}
        unit="percent"
        series={many}
        periodLabel={t("resources.periods.1h")}
      />,
    );

    expect(container.querySelectorAll("[data-series-label]")).toHaveLength(
      MAX_LABELED_SERIES,
    );
    expect(screen.getByText("s9 · 45 %")).toBeDefined();
    expect(screen.getByText("s2 · 10 %")).toBeDefined();
    expect(screen.queryByText("s1 · 5 %")).toBeNull();
    expect(screen.queryByText("s0 · 0 %")).toBeNull();
  });

  it("shows on hover a tooltip with each series value and the time", () => {
    const { container } = render(
      <ResourceChart
        title={t("appDetail.cpu")}
        unit="percent"
        series={TWO_SERIES}
        periodLabel={t("resources.periods.1h")}
      />,
    );
    const svg = screen.getByRole("img");
    mockSvgRect(svg);
    const domain = computeDomain(TWO_SERIES, "percent");
    if (!domain) {
      throw new Error("domaine attendu");
    }
    const [middleX] = projectPoint(T0 + 60, 0, domain);

    fireEvent.mouseMove(svg, { clientX: middleX });

    expect(within(tooltip()).getByText(formatChartTime(T0 + 60))).toBeDefined();
    expect(within(tooltip()).getByText("20 %")).toBeDefined();
    expect(within(tooltip()).getByText("60 %")).toBeDefined();
    expect(container.querySelectorAll("[data-series-label]")).toHaveLength(2);

    fireEvent.mouseLeave(svg);
    expect(document.querySelector('[aria-live="polite"]')).toBeNull();
  });

  it("moves with the arrow keys when the chart has the focus", () => {
    render(
      <ResourceChart
        title={t("appDetail.cpu")}
        unit="percent"
        series={TWO_SERIES}
        periodLabel={t("resources.periods.1h")}
      />,
    );
    const svg = screen.getByRole("img");
    expect(svg.getAttribute("tabindex")).toBe("0");

    // Le focus affiche le dernier instant ; la flèche gauche recule d'un pas.
    fireEvent.focus(svg);
    expect(within(tooltip()).getByText("30 %")).toBeDefined();
    fireEvent.keyDown(svg, { key: "ArrowLeft" });
    expect(within(tooltip()).getByText("20 %")).toBeDefined();
    expect(within(tooltip()).getByText("60 %")).toBeDefined();
    fireEvent.keyDown(svg, { key: "Escape" });
    expect(document.querySelector('[aria-live="polite"]')).toBeNull();
  });

  it("highlights the curve of a hovered label and dims the others", () => {
    const { container } = render(
      <ResourceChart
        title={t("appDetail.cpu")}
        unit="percent"
        series={TWO_SERIES}
        periodLabel={t("resources.periods.1h")}
      />,
    );
    const polylines = container.querySelectorAll("path.chart-line");
    const label = screen.getByText("node-b · 70 %").closest("g");
    if (!label) {
      throw new Error("label expected");
    }

    fireEvent.mouseEnter(label);

    expect(polylines[1].getAttribute("stroke-width")).toBe("3.5");
    expect(polylines[1].getAttribute("class")).toContain("opacity-100");
    expect(polylines[0].getAttribute("class")).toContain("opacity-30");

    fireEvent.mouseLeave(label);
    expect(polylines[0].getAttribute("class")).toContain("opacity-100");
  });

  it("names the chart with its title and period", () => {
    render(
      <ResourceChart
        title={t("appDetail.cpu")}
        unit="percent"
        series={SERIES}
        periodLabel={t("resources.periods.1h")}
      />,
    );

    expect(screen.getByRole("img", { name: "Processeur, 1 h" })).toBeDefined();
    expect(screen.getByText("node-1 · 30 %")).toBeDefined();
  });

  it("shows an empty state when no series has a point", () => {
    render(
      <ResourceChart
        title={t("appDetail.memory")}
        unit="bytes"
        series={[]}
        periodLabel={t("resources.periods.6h")}
      />,
    );

    expect(screen.queryByRole("img")).toBeNull();
    expect(
      screen.getByText(
        t("charts.noData", { period: t("resources.periods.6h") }),
      ),
    ).toBeDefined();
  });
});

describe("formatSeriesLabel", () => {
  it("truncates a name too long and keeps the value", () => {
    expect(formatSeriesLabel("node-1", "30 %")).toBe("node-1 · 30 %");
    expect(formatSeriesLabel("shop/api-gateway-long", "30 %")).toBe(
      "shop/api-ga… · 30 %",
    );
  });
});

describe("formatMetricValue", () => {
  it("writes percentages and millicores with their unit", () => {
    expect(formatMetricValue(41.5, "percent")).toBe("41,5 %");
    expect(formatMetricValue(250, "millicores")).toBe("250 m");
  });

  it("converts bytes to binary units", () => {
    expect(formatBytes(512)).toBe("512 o");
    expect(formatBytes(1024 * 1024 * 1536)).toBe("1,5 Gio");
  });
});

describe("gaugeLevel", () => {
  it("goes from healthy to warning then critical with a level not shown by color only", () => {
    expect(gaugeLevel(null)).toBe("unknown");
    expect(gaugeLevel(50)).toBe("ok");
    expect(gaugeLevel(75)).toBe("warning");
    expect(gaugeLevel(95)).toBe("critical");
  });
});
