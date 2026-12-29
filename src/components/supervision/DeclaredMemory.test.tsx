import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MetricSeries } from "@/models";
import { DeclaredMemory } from "./DeclaredMemory";
import { buildDeclaredMemory, memoryLevel } from "./declared-memory";
import { t } from "@/i18n/testing";

const MIB = 1024 * 1024;

function series(name: string, value: number): MetricSeries {
  return {
    labels: { scope: "namespace", name },
    points: [[1767229200, value]],
  };
}

describe("buildDeclaredMemory", () => {
  it("joins used and declared memory by namespace, sorted by usage", () => {
    const summary = buildDeclaredMemory(
      [series("zitadel", 846 * MIB), series("nexus", 2184 * MIB)],
      [series("nexus", 3072 * MIB), series("zitadel", 0)],
    );
    expect(summary.rows.map((row) => row.name)).toEqual(["nexus", "zitadel"]);
    expect(summary.used).toBe(3030 * MIB);
    expect(summary.declared).toBe(3072 * MIB);
    expect(summary.undeclared).toBe(1);
    expect(summary.max).toBe(3072 * MIB);
  });

  it("keeps a namespace known only by its declaration", () => {
    const summary = buildDeclaredMemory([], [series("idle", 64 * MIB)]);
    expect(summary.rows).toEqual([
      {
        name: "idle",
        used: null,
        declared: 64 * MIB,
        recommended: null,
        pressure: false,
      },
    ]);
    expect(summary.undeclared).toBe(0);
  });

  it("adds the VPA recommendation and flags namespaces above 80% of their declaration", () => {
    const summary = buildDeclaredMemory(
      [series("nexus", 900 * MIB), series("harbor", 100 * MIB)],
      [series("nexus", 1024 * MIB), series("harbor", 512 * MIB)],
      [series("nexus", 1100 * MIB), series("ghost", 64 * MIB)],
    );
    const nexus = summary.rows.find((row) => row.name === "nexus");
    expect(nexus?.recommended).toBe(1100 * MIB);
    expect(nexus?.pressure).toBe(true);
    expect(summary.rows.find((row) => row.name === "harbor")?.pressure).toBe(
      false,
    );
    expect(summary.rows.some((row) => row.name === "ghost")).toBe(false);
    expect(summary.pressured).toBe(1);
    expect(summary.max).toBe(1100 * MIB);
  });
});

describe("memoryLevel", () => {
  it("follows the declaration of the namespace", () => {
    const { rows } = buildDeclaredMemory(
      [
        series("calm", 100 * MIB),
        series("short", 900 * MIB),
        series("undeclared", 50 * MIB),
      ],
      [series("calm", 1024 * MIB), series("short", 1024 * MIB)],
    );
    expect(
      Object.fromEntries(rows.map((row) => [row.name, memoryLevel(row)])),
    ).toEqual({ calm: "ok", short: "warning", undeclared: "info" });
  });
});

describe("DeclaredMemory", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows totals and a line per namespace", () => {
    render(
      <DeclaredMemory
        usedSeries={[series("nexus", 2048 * MIB), series("zitadel", 512 * MIB)]}
        declaredSeries={[series("nexus", 3072 * MIB)]}
      />,
    );
    expect(screen.getByText(t("declaredMemory.title"))).toBeDefined();
    const list = screen.getByRole("list", {
      name: t("declaredMemory.caption"),
    });
    expect(list.textContent).toContain("nexus");
    expect(list.textContent).toContain(
      t("declaredMemory.rowUndeclared", { used: "512 Mio" }),
    );
    expect(screen.getByText("1")).toBeDefined();
  });

  it("shows the recommendation and warns about a namespace short of memory", () => {
    render(
      <DeclaredMemory
        usedSeries={[series("nexus", 900 * MIB)]}
        declaredSeries={[series("nexus", 1024 * MIB)]}
        recommendedSeries={[series("nexus", 1100 * MIB)]}
      />,
    );
    const list = screen.getByRole("list", {
      name: t("declaredMemory.caption"),
    });
    expect(list.textContent).toContain(
      t("declaredMemory.rowRecommended", { recommended: "1,1 Gio" }),
    );
    expect(screen.getByText(t("declaredMemory.pressure"))).toBeDefined();
  });

  it("shows an empty state without measurements", () => {
    render(<DeclaredMemory usedSeries={[]} declaredSeries={[]} />);
    expect(screen.getByText(t("declaredMemory.none"))).toBeDefined();
  });
});
