import { describe, expect, it } from "vitest";
import { HOME_ANOMALY_ROWS, healthCounts, unhealthyApps } from "./app-health";

// Applications de test : deux saines, une en erreur.
const APPS = [
  { healthy: true, repairsLastHour: 0 },
  { healthy: false, repairsLastHour: 2 },
  { healthy: true, repairsLastHour: 1 },
];

describe("unhealthyApps", () => {
  it("ne garde que les applications en erreur", () => {
    expect(unhealthyApps(APPS)).toEqual([APPS[1]]);
  });
});

describe("HOME_ANOMALY_ROWS", () => {
  it("limite le tableau court à cinq applications", () => {
    expect(HOME_ANOMALY_ROWS).toBe(5);
  });
});

describe("healthCounts", () => {
  it("renvoie zéro partout sans application", () => {
    expect(healthCounts([])).toEqual({ healthy: 0, total: 0, unhealthy: 0 });
  });

  it("compte toutes les applications saines quand aucune n'est en erreur", () => {
    expect(healthCounts([APPS[0], APPS[2]])).toEqual({
      healthy: 2,
      total: 2,
      unhealthy: 0,
    });
  });

  it("sépare les applications saines et celles en erreur", () => {
    expect(healthCounts(APPS)).toEqual({ healthy: 2, total: 3, unhealthy: 1 });
  });
});
