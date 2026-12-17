import { describe, expect, it } from "vitest";
import { getBreadcrumbs, getNavEntries } from "./navigation";

describe("getNavEntries", () => {
  it("ne garde que les entrées du portail pour un utilisateur sans supervision", () => {
    expect(
      getNavEntries({ canPortal: true, canSupervise: false }).map(
        (entry) => entry.label,
      ),
    ).toEqual(["Accueil", "Services"]);
  });

  it("garde les cinq entrées pour le superadmin", () => {
    expect(
      getNavEntries({ canPortal: true, canSupervise: true }).map(
        (entry) => entry.label,
      ),
    ).toEqual([
      "Accueil",
      "Services",
      "Applications",
      "Ressources",
      "Activité",
    ]);
  });
});

describe("getBreadcrumbs", () => {
  it("donne Accueil seul sur la page d'accueil", () => {
    expect(getBreadcrumbs("/")).toEqual([{ label: "Accueil" }]);
  });

  it("préfixe les autres pages par Accueil", () => {
    expect(getBreadcrumbs("/applications")).toEqual([
      { label: "Accueil", href: "/" },
      { label: "Applications" },
    ]);
    expect(getBreadcrumbs("/activite")).toEqual([
      { label: "Accueil", href: "/" },
      { label: "Activité" },
    ]);
  });

  it("reste vide pour un chemin inconnu", () => {
    expect(getBreadcrumbs("/inconnu")).toEqual([]);
  });
});
