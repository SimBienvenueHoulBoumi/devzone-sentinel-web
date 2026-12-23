import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "./format";

// Instant de référence fixe : les dates relatives ne dépendent ainsi pas de l'heure réelle.
const NOW = new Date("2026-12-16T12:00:00Z");

describe("formatRelativeTime", () => {
  it("gives a past time in minutes", () => {
    const date = new Date("2026-12-16T11:55:00Z");

    expect(formatRelativeTime(date, NOW)).toBe("il y a 5 minutes");
  });

  it("gives a recent past time in seconds", () => {
    const date = new Date("2026-12-16T11:59:30Z");

    expect(formatRelativeTime(date, NOW)).toBe("il y a 30 secondes");
  });

  it("gives a past time of several hours in hours", () => {
    const date = new Date("2026-12-16T09:00:00Z");

    expect(formatRelativeTime(date, NOW)).toBe("il y a 3 heures");
  });

  it("says now for the very instant", () => {
    expect(formatRelativeTime(NOW, NOW)).toBe("maintenant");
  });
});
