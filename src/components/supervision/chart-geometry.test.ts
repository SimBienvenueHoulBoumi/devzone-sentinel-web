import { describe, expect, it } from "vitest";
import {
  CHART_SIZE,
  LABEL_STYLE,
  computeDomain,
  indexAtSvgX,
  labeledIndexes,
  nearestPoint,
  stackLabelY,
} from "./chart-geometry";
import type { MetricSeries } from "@/models";

// Zone de tracé verticale utilisée par les étiquettes : de haut en bas du graphique.
const TOP = CHART_SIZE.top;
const BOTTOM = CHART_SIZE.height - CHART_SIZE.bottom;
// Hauteur d'une étiquette plus son écart : deux étiquettes voisines ont leurs centres à ce pas.
const STEP = LABEL_STYLE.height + LABEL_STYLE.gap;

describe("stackLabelY", () => {
  it.each([
    {
      name: "une seule étiquette garde son ordonnée",
      desired: [100],
      expected: [100],
    },
    {
      name: "une étiquette au-dessus du graphique est ramenée en haut",
      desired: [0],
      expected: [TOP + LABEL_STYLE.height / 2],
    },
    {
      name: "deux étiquettes au même niveau s'écartent d'un pas",
      desired: [100, 100],
      expected: [100, 100 + STEP],
    },
    {
      name: "trois étiquettes collées en haut s'empilent vers le bas sans sortir",
      desired: [0, 0, 0],
      expected: [
        TOP + LABEL_STYLE.height / 2,
        TOP + LABEL_STYLE.height / 2 + STEP,
        TOP + LABEL_STYLE.height / 2 + 2 * STEP,
      ],
    },
    {
      name: "trois étiquettes collées en bas remontent sans sortir",
      desired: [300, 300, 300],
      expected: [
        BOTTOM - LABEL_STYLE.height / 2 - 2 * STEP,
        BOTTOM - LABEL_STYLE.height / 2 - STEP,
        BOTTOM - LABEL_STYLE.height / 2,
      ],
    },
    {
      name: "les ordonnées sont rendues dans l'ordre d'entrée",
      desired: [100, 50],
      expected: [100, 50],
    },
  ])("$name", ({ desired, expected }) => {
    expect(stackLabelY(desired, TOP, BOTTOM)).toEqual(expected);
  });

  it("garde au moins un pas entre deux étiquettes voisines", () => {
    const ys = stackLabelY([120, 125, 130], TOP, BOTTOM);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(STEP);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(STEP);
  });
});

describe("labeledIndexes", () => {
  it("garde toutes les séries avec une valeur quand il y en a moins que la limite", () => {
    expect(labeledIndexes([10, null, 30], 8)).toEqual([0, 2]);
  });

  it("ne garde que les plus fortes dernières valeurs au-delà de la limite", () => {
    const values = [5, 40, 10, 90, 20];
    expect(labeledIndexes(values, 2)).toEqual([1, 3]);
  });
});

describe("nearestPoint et indexAtSvgX", () => {
  const points: [number, number][] = [
    [100, 1],
    [160, 2],
    [220, 3],
  ];

  it("prend le point le plus proche en temps", () => {
    expect(nearestPoint(points, 150)).toEqual([160, 2]);
    expect(nearestPoint([], 150)).toBeNull();
  });

  it("renvoie null hors de la zone de tracé", () => {
    const domain = { xMin: 100, xMax: 220, yMin: 0, yMax: 100 };
    expect(indexAtSvgX([100, 160, 220], 10, domain)).toBeNull();
    expect(
      indexAtSvgX(
        [100, 160, 220],
        CHART_SIZE.width - CHART_SIZE.right + 1,
        domain,
      ),
    ).toBeNull();
  });

  it("renvoie l'index de l'instant le plus proche dans la zone de tracé", () => {
    const domain = { xMin: 100, xMax: 220, yMin: 0, yMax: 100 };
    const middle =
      CHART_SIZE.left +
      (CHART_SIZE.width - CHART_SIZE.left - CHART_SIZE.right) / 2;
    expect(indexAtSvgX([100, 160, 220], middle, domain)).toBe(1);
  });
});

describe("computeDomain", () => {
  it("renvoie null sans aucun point", () => {
    const empty: MetricSeries[] = [{ labels: { name: "a" }, points: [] }];
    expect(computeDomain(empty, "percent")).toBeNull();
  });
});
