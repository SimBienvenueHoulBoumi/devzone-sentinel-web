import { describe, expect, it } from "vitest";
import {
  clusterStatusView,
  countReadyNodes,
  formatLastSeen,
  parseLastSeen,
} from "./cluster-format";

// Instant de référence fixe : les durées relatives ne dépendent ainsi pas de l'heure réelle.
const NOW = new Date("2026-12-16T12:00:00Z");

describe("formatLastSeen", () => {
  it("exprime un contact récent en secondes, au format court", () => {
    expect(formatLastSeen("2026-12-16T11:59:48Z", NOW)).toBe("il y a 12 s");
  });

  it("dit « à l'instant » sous cinq secondes", () => {
    expect(formatLastSeen("2026-12-16T11:59:57Z", NOW)).toBe("à l'instant");
  });

  it("exprime un contact de plusieurs minutes en minutes", () => {
    expect(formatLastSeen("2026-12-16T11:55:00Z", NOW)).toBe("il y a 5 min");
  });

  it("exprime un contact de plusieurs heures en heures", () => {
    expect(formatLastSeen("2026-12-16T09:00:00Z", NOW)).toBe("il y a 3 h");
  });

  it("exprime un contact ancien en jours", () => {
    expect(formatLastSeen("2026-12-13T12:00:00Z", NOW)).toBe("il y a 3 j");
  });

  it("dit « jamais » sans contact", () => {
    expect(formatLastSeen(null, NOW)).toBe("jamais");
  });

  it("dit « jamais » pour une date illisible", () => {
    expect(formatLastSeen("pas-une-date", NOW)).toBe("jamais");
  });

  it("ne produit pas de durée négative pour une date future", () => {
    expect(formatLastSeen("2026-12-16T12:00:30Z", NOW)).toBe("à l'instant");
  });
});

describe("parseLastSeen", () => {
  it("renvoie null sans date, et le temps en millisecondes sinon", () => {
    expect(parseLastSeen(null)).toBeNull();
    expect(parseLastSeen("2026-12-16T11:59:48Z")).toBe(
      Date.parse("2026-12-16T11:59:48Z"),
    );
  });
});

describe("countReadyNodes", () => {
  it("compte les nœuds prêts sur le total", () => {
    expect(
      countReadyNodes([
        { name: "node-1", ready: true },
        { name: "node-2", ready: false },
        { name: "node-3", ready: true },
      ]),
    ).toEqual({ ready: 2, total: 3 });
  });

  it("renvoie zéro pour un cluster sans nœud remonté", () => {
    expect(countReadyNodes([])).toEqual({ ready: 0, total: 0 });
  });
});

describe("clusterStatusView", () => {
  it("donne le libellé et le niveau de chaque état", () => {
    expect(clusterStatusView("connected")).toMatchObject({
      level: "ok",
      label: "Connecté",
    });
    expect(clusterStatusView("unreachable")).toMatchObject({
      level: "critical",
      label: "Injoignable",
    });
    expect(clusterStatusView("pending")).toMatchObject({
      level: "info",
      label: "En attente",
    });
  });

  it("trie les états à risque avant les états sains", () => {
    expect(clusterStatusView("unreachable").rank).toBeLessThan(
      clusterStatusView("pending").rank,
    );
    expect(clusterStatusView("pending").rank).toBeLessThan(
      clusterStatusView("connected").rank,
    );
  });
});
