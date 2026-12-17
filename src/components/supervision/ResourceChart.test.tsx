import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MetricSeries } from "@/models";
import { ResourceChart } from "./ResourceChart";
import { gaugeLevel, formatBytes, formatMetricValue } from "./metrics-format";

// Série de test : trois points pour un nœud, valeurs en pourcentage (min 30, max 55, dernière 30).
const SERIES: MetricSeries[] = [
  {
    labels: { scope: "node", name: "node-1" },
    points: [
      [1767229200, 40],
      [1767229230, 55],
      [1767229260, 30],
    ],
  },
];

describe("ResourceChart", () => {
  afterEach(() => {
    cleanup();
  });

  it("affiche une légende compacte : pastille de couleur et nom de série", () => {
    render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={SERIES}
        periodLabel="1 h"
      />,
    );

    expect(screen.getByText("node-1")).toBeDefined();
    expect(screen.getByRole("img", { name: "Processeur, 1 h" })).toBeDefined();
  });

  it("n'affiche plus la liste de phrases sous la courbe", () => {
    const { container } = render(
      <ResourceChart
        title="Processeur"
        unit="percent"
        series={SERIES}
        periodLabel="1 h"
      />,
    );

    expect(container.textContent).not.toContain("node-1 : dernière valeur");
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
