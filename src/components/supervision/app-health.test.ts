import { describe, expect, it } from "vitest";
import { HOME_ANOMALY_ROWS, unhealthyApps } from "./app-health";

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
