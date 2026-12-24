import { describe, expect, it } from "vitest";
import {
  CHART_SIZE,
  LABEL_STYLE,
  computeDomain,
  xTicks,
  yTicks,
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
      name: "a single label keeps its y",
      desired: [100],
      expected: [100],
    },
    {
      name: "a label above the chart is brought back to the top",
      desired: [0],
      expected: [TOP + LABEL_STYLE.height / 2],
    },
    {
      name: "two labels at the same level move one step apart",
      desired: [100, 100],
      expected: [100, 100 + STEP],
    },
    {
      name: "three labels stuck at the top stack downwards without leaving",
      desired: [0, 0, 0],
      expected: [
        TOP + LABEL_STYLE.height / 2,
        TOP + LABEL_STYLE.height / 2 + STEP,
        TOP + LABEL_STYLE.height / 2 + 2 * STEP,
      ],
    },
    {
      name: "three labels stuck at the bottom move up without leaving",
      desired: [300, 300, 300],
      expected: [
        BOTTOM - LABEL_STYLE.height / 2 - 2 * STEP,
        BOTTOM - LABEL_STYLE.height / 2 - STEP,
        BOTTOM - LABEL_STYLE.height / 2,
      ],
    },
    {
      name: "y values come back in input order",
      desired: [100, 50],
      expected: [100, 50],
    },
  ])("$name", ({ desired, expected }) => {
    expect(stackLabelY(desired, TOP, BOTTOM)).toEqual(expected);
  });

  it("keeps at least one step between two neighbour labels", () => {
    const ys = stackLabelY([120, 125, 130], TOP, BOTTOM);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(STEP);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(STEP);
  });
});

describe("labeledIndexes", () => {
  it("keeps every series with a value when there are fewer than the limit", () => {
    expect(labeledIndexes([10, null, 30], 8)).toEqual([0, 2]);
  });

  it("keeps only the highest latest values beyond the limit", () => {
    const values = [5, 40, 10, 90, 20];
    expect(labeledIndexes(values, 2)).toEqual([1, 3]);
  });
});

describe("nearestPoint and indexAtSvgX", () => {
  const points: [number, number][] = [
    [100, 1],
    [160, 2],
    [220, 3],
  ];

  it("takes the point nearest in time", () => {
    expect(nearestPoint(points, 150)).toEqual([160, 2]);
    expect(nearestPoint([], 150)).toBeNull();
  });

  it("returns null outside the plot area", () => {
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

  it("returns the index of the nearest instant in the plot area", () => {
    const domain = { xMin: 100, xMax: 220, yMin: 0, yMax: 100 };
    const middle =
      CHART_SIZE.left +
      (CHART_SIZE.width - CHART_SIZE.left - CHART_SIZE.right) / 2;
    expect(indexAtSvgX([100, 160, 220], middle, domain)).toBe(1);
  });
});

describe("computeDomain", () => {
  it("returns null without any point", () => {
    const empty: MetricSeries[] = [{ labels: { name: "a" }, points: [] }];
    expect(computeDomain(empty, "percent")).toBeNull();
  });
});

describe("axis ticks", () => {
  it("rounds the top of the scale and keeps percentages at 100", () => {
    const series: MetricSeries[] = [
      {
        labels: { name: "a" },
        points: [
          [0, 0],
          [60, 87],
        ],
      },
    ];
    expect(computeDomain(series, "bytes")?.yMax).toBe(100);
    expect(computeDomain(series, "percent")?.yMax).toBe(100);
  });

  it("gives round values from 0 to the top", () => {
    expect(yTicks({ xMin: 0, xMax: 1, yMin: 0, yMax: 100 })).toEqual([
      0, 20, 40, 60, 80, 100,
    ]);
  });

  it("places the time ticks on round instants inside the window", () => {
    const ticks = xTicks({
      xMin: 1_000,
      xMax: 1_000 + 3_600,
      yMin: 0,
      yMax: 1,
    });
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks.length).toBeLessThanOrEqual(5);
    for (const tick of ticks) {
      expect(tick % 900).toBe(0);
      expect(tick).toBeGreaterThanOrEqual(1_000);
      expect(tick).toBeLessThanOrEqual(4_600);
    }
  });
});
