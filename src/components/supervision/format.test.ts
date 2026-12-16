import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "./format";

// Instant de référence fixe : les dates relatives ne dépendent ainsi pas de l'heure réelle.
const NOW = new Date("2026-12-16T12:00:00Z");

describe("formatRelativeTime", () => {
  it("exprime un passé en minutes", () => {
    const date = new Date("2026-12-16T11:55:00Z");

    expect(formatRelativeTime(date, NOW)).toBe("il y a 5 minutes");
  });

  it("exprime un passé récent en secondes", () => {
    const date = new Date("2026-12-16T11:59:30Z");

    expect(formatRelativeTime(date, NOW)).toBe("il y a 30 secondes");
  });

  it("exprime un passé de plusieurs heures en heures", () => {
    const date = new Date("2026-12-16T09:00:00Z");

    expect(formatRelativeTime(date, NOW)).toBe("il y a 3 heures");
  });

  it("dit « maintenant » pour l'instant même", () => {
    expect(formatRelativeTime(NOW, NOW)).toBe("maintenant");
  });
});
