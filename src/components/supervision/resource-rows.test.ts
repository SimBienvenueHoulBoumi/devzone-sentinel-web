import { describe, expect, it } from "vitest";
import type { MetricSeries } from "@/models";
import { buildResourceRows } from "./resource-rows";

// Série de test : trois points pour un nœud.
function series(name: string, points: [number, number][]): MetricSeries {
  return { labels: { scope: "node", name }, points };
}

describe("buildResourceRows", () => {
  it("fusionne CPU et mémoire par nom, min et max", () => {
    const cpu: MetricSeries[] = [
      series("node-1", [
        [1767229200, 40],
        [1767229230, 55],
        [1767229260, 30],
      ]),
    ];
    const memory: MetricSeries[] = [
      series("node-1", [
        [1767229200, 1_000],
        [1767229230, 2_000],
        [1767229260, 500],
      ]),
    ];

    const rows = buildResourceRows(cpu, memory);

    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("node-1");
    expect(rows[0].cpu.last).toBe(30);
    expect(rows[0].cpu.min).toBe(30);
    expect(rows[0].cpu.max).toBe(55);
    expect(rows[0].memory.last).toBe(500);
    expect(rows[0].memory.min).toBe(500);
    expect(rows[0].memory.max).toBe(2_000);
  });

  it("trie par CPU actuel décroissant", () => {
    const cpu: MetricSeries[] = [
      series("node-a", [[1767229200, 20]]),
      series("node-b", [[1767229200, 80]]),
      series("node-c", [[1767229200, 50]]),
    ];
    const memory: MetricSeries[] = [
      series("node-a", [[1767229200, 100]]),
      series("node-b", [[1767229200, 100]]),
      series("node-c", [[1767229200, 100]]),
    ];

    const rows = buildResourceRows(cpu, memory);

    expect(rows.map((row) => row.name)).toEqual(["node-b", "node-c", "node-a"]);
  });

  it("gère les séries vides sans point", () => {
    const cpu: MetricSeries[] = [series("node-1", [])];
    const memory: MetricSeries[] = [series("node-1", [])];

    const rows = buildResourceRows(cpu, memory);

    expect(rows).toHaveLength(1);
    expect(rows[0].cpu.last).toBeNull();
    expect(rows[0].cpu.min).toBeNull();
    expect(rows[0].cpu.max).toBeNull();
    expect(rows[0].memory.last).toBeNull();
  });

  it("assigne une couleur distincte à chaque série", () => {
    const cpu: MetricSeries[] = [
      series("node-1", [[1767229200, 10]]),
      series("node-2", [[1767229200, 20]]),
    ];
    const memory: MetricSeries[] = [];

    const rows = buildResourceRows(cpu, memory);

    expect(rows[0].colorClass).not.toBe(rows[1].colorClass);
  });
});
