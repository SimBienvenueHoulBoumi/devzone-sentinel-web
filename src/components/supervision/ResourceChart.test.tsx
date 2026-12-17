import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

  it("pose une étiquette par série avec son nom et sa dernière valeur", () => {
    const { container } = render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={TWO_SERIES}
        periodLabel="1 h"
      />,
    );

    expect(screen.getByText("node-a · 30 %")).toBeDefined();
    expect(screen.getByText("node-b · 70 %")).toBeDefined();
    expect(container.querySelectorAll("[data-series-label]")).toHaveLength(2);
    expect(screen.getByRole("img", { name: "Processeur, 1 h" })).toBeDefined();
  });

  it("n'affiche plus de légende sous le graphique", () => {
    const { container } = render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={TWO_SERIES}
        periodLabel="1 h"
      />,
    );

    expect(container.querySelector("ul")).toBeNull();
    expect(container.querySelector("li")).toBeNull();
  });

  it("limite les étiquettes aux 8 séries dont la dernière valeur est la plus forte", () => {
    const many: MetricSeries[] = Array.from({ length: 10 }, (_, index) => ({
      labels: { scope: "node", name: `s${index}` },
      points: [[T0, index * 5]] as [number, number][],
    }));

    const { container } = render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={many}
        periodLabel="1 h"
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

  it("affiche au survol une info-bulle avec la valeur de chaque série et l'heure", () => {
    const { container } = render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={TWO_SERIES}
        periodLabel="1 h"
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

    expect(screen.getByText(formatChartTime(T0 + 60))).toBeDefined();
    expect(screen.getByText("20 %")).toBeDefined();
    expect(screen.getByText("60 %")).toBeDefined();
    expect(container.querySelectorAll("[data-series-label]")).toHaveLength(2);

    fireEvent.mouseLeave(svg);
    expect(screen.queryByText("60 %")).toBeNull();
  });

  it("navigue au clavier avec les flèches quand le graphique a le focus", () => {
    render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={TWO_SERIES}
        periodLabel="1 h"
      />,
    );
    const svg = screen.getByRole("img");
    expect(svg.getAttribute("tabindex")).toBe("0");

    // Le focus affiche le dernier instant ; la flèche gauche recule d'un pas.
    fireEvent.focus(svg);
    expect(screen.getByText("30 %")).toBeDefined();
    fireEvent.keyDown(svg, { key: "ArrowLeft" });
    expect(screen.getByText("20 %")).toBeDefined();
    expect(screen.getByText("60 %")).toBeDefined();
    fireEvent.keyDown(svg, { key: "Escape" });
    expect(screen.queryByText("60 %")).toBeNull();
  });

  it("met en avant la courbe d'une étiquette survolée et atténue les autres", () => {
    const { container } = render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={TWO_SERIES}
        periodLabel="1 h"
      />,
    );
    const polylines = container.querySelectorAll("polyline");
    const label = screen.getByText("node-b · 70 %").closest("g");
    if (!label) {
      throw new Error("étiquette attendue");
    }

    fireEvent.mouseEnter(label);

    expect(polylines[1].getAttribute("stroke-width")).toBe("3.5");
    expect(polylines[1].getAttribute("class")).toContain("opacity-100");
    expect(polylines[0].getAttribute("class")).toContain("opacity-30");

    fireEvent.mouseLeave(label);
    expect(polylines[0].getAttribute("class")).toContain("opacity-100");
  });

  it("nomme le graphique par son titre et sa période", () => {
    render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={SERIES}
        periodLabel="1 h"
      />,
    );

    expect(screen.getByRole("img", { name: "Processeur, 1 h" })).toBeDefined();
    expect(screen.getByText("node-1 · 30 %")).toBeDefined();
  });

  it("affiche un état vide quand aucune série n'a de point", () => {
    render(
      <ResourceChart
        title="Mémoire"
        unit="bytes"
        series={[]}
        periodLabel="6 h"
      />,
    );

    expect(screen.queryByRole("img")).toBeNull();
    expect(
      screen.getByText("Aucune donnée sur la période (6 h)."),
    ).toBeDefined();
  });
});

describe("formatSeriesLabel", () => {
  it("tronque un nom trop long et garde la valeur", () => {
    expect(formatSeriesLabel("node-1", "30 %")).toBe("node-1 · 30 %");
    expect(formatSeriesLabel("shop/api-gateway-long", "30 %")).toBe(
      "shop/api-ga… · 30 %",
    );
  });
});

describe("formatMetricValue", () => {
  it("écrit les pourcentages et les millicores avec leur unité", () => {
    expect(formatMetricValue(41.5, "percent")).toBe("41,5 %");
    expect(formatMetricValue(250, "millicores")).toBe("250 m");
  });

  it("convertit les octets en unités binaires", () => {
    expect(formatBytes(512)).toBe("512 o");
    expect(formatBytes(1024 * 1024 * 1536)).toBe("1,5 Gio");
  });
});

describe("gaugeLevel", () => {
  it("passe de sain à attention puis critique avec un niveau sans couleur seule", () => {
    expect(gaugeLevel(null)).toBe("unknown");
    expect(gaugeLevel(50)).toBe("ok");
    expect(gaugeLevel(75)).toBe("warning");
    expect(gaugeLevel(95)).toBe("critical");
  });
});
