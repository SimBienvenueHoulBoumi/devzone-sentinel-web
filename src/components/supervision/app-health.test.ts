import { describe, expect, it } from "vitest";
import { HOME_ANOMALY_ROWS, healthCounts, unhealthyApps } from "./app-health";

// Applications de test : deux saines, une en erreur.
const APPS = [
  { healthy: true, repairsLastHour: 0 },
  { healthy: false, repairsLastHour: 2 },
  { healthy: true, repairsLastHour: 1 },
];

describe("unhealthyApps", () => {
  it("keeps only the failing applications", () => {
    expect(unhealthyApps(APPS)).toEqual([APPS[1]]);
  });
});

describe("HOME_ANOMALY_ROWS", () => {
  it("limits the short table to five applications", () => {
    expect(HOME_ANOMALY_ROWS).toBe(5);
  });
});

describe("healthCounts", () => {
  it("returns zero everywhere without applications", () => {
    expect(healthCounts([])).toEqual({ healthy: 0, total: 0, unhealthy: 0 });
  });

  it("counts all applications healthy when none is failing", () => {
    expect(healthCounts([APPS[0], APPS[2]])).toEqual({
      healthy: 2,
      total: 2,
      unhealthy: 0,
    });
  });

  it("splits healthy and failing applications", () => {
    expect(healthCounts(APPS)).toEqual({ healthy: 2, total: 3, unhealthy: 1 });
  });
});
