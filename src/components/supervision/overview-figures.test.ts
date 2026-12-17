import { describe, expect, it } from "vitest";
import type { MetricSeries, PlatformEventRecord } from "@/models";
import {
  buildOverviewAlerts,
  computeAppFigures,
  latestDate,
  peakPercent,
  unhealthyApps,
} from "./overview-figures";

// Applications de test : deux saines, une en erreur, avec des réparations pour vérifier la somme.
const APPS = [
  { healthy: true, repairsLastHour: 0 },
  { healthy: false, repairsLastHour: 2 },
  { healthy: true, repairsLastHour: 1 },
];

// Série d'un nœud : une seule valeur courante, pour tester le pic.
function series(name: string, value: number): MetricSeries {
  return { labels: { scope: "node", name }, points: [[1767229200, value]] };
}

// Événement de test : sert à ouvrir ou fermer une saturation.
function event(
  id: string,
  kind: PlatformEventRecord["kind"],
  subject: string,
): PlatformEventRecord {
  return {
    id,
    time: new Date("2026-12-16T10:00:00Z"),
    source: "sentinel",
    kind,
    severity: "warning",
    subject,
    message: "",
  };
}

describe("computeAppFigures", () => {
  it("compte les applications saines, en erreur et la somme des réparations", () => {
    expect(computeAppFigures(APPS)).toEqual({
      total: 3,
      healthy: 2,
      unhealthy: 1,
      repairsLastHour: 3,
    });
  });

  it("renvoie des zéros pour une liste vide", () => {
    expect(computeAppFigures([])).toEqual({
      total: 0,
      healthy: 0,
      unhealthy: 0,
      repairsLastHour: 0,
    });
  });
});

describe("unhealthyApps", () => {
  it("ne garde que les applications en erreur", () => {
    expect(unhealthyApps(APPS)).toEqual([APPS[1]]);
  });
});

describe("peakPercent", () => {
  it("renvoie la plus forte dernière valeur parmi les nœuds", () => {
    expect(peakPercent([series("node-1", 40), series("node-2", 82)])).toBe(82);
  });

  it("renvoie null sans aucune série ayant une valeur", () => {
    expect(peakPercent([])).toBeNull();
    expect(
      peakPercent([{ labels: { name: "node-1" }, points: [] }]),
    ).toBeNull();
  });
});

describe("latestDate", () => {
  it("renvoie la date la plus récente en ignorant les absences", () => {
    const early = new Date("2026-12-16T10:00:00Z");
    const late = new Date("2026-12-16T10:05:00Z");
    expect(latestDate([early, null, late])?.getTime()).toBe(late.getTime());
  });

  it("renvoie null quand toutes les dates sont absentes", () => {
    expect(latestDate([null, null])).toBeNull();
  });
});

describe("buildOverviewAlerts", () => {
  it("n'ajoute aucune alerte quand tout va bien", () => {
    expect(buildOverviewAlerts(0, [])).toEqual([]);
  });

  it("lie l'alerte d'application en erreur à la vue Applications", () => {
    const [alert] = buildOverviewAlerts(2, []);
    expect(alert?.id).toBe("unhealthy");
    expect(alert?.message).toContain("2 applications ne répondent pas");
    expect(alert?.link?.href).toBe("/supervision/applications");
  });

  it("signale une saturation ouverte et la lie aux ressources", () => {
    const alerts = buildOverviewAlerts(0, [
      event("1", "saturation_start", "node-1"),
    ]);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.message).toContain("node-1 est saturé");
    expect(alerts[0]?.link?.href).toBe("/supervision/ressources");
  });

  it("ne signale pas une saturation déjà terminée", () => {
    const alerts = buildOverviewAlerts(0, [
      event("1", "saturation_start", "node-1"),
      event("2", "saturation_end", "node-1"),
    ]);
    expect(alerts).toEqual([]);
  });
});
