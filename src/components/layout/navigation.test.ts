import { Settings } from "lucide-react";
import { describe, expect, it } from "vitest";
import { getBreadcrumbs, getNavEntries, NAV_ENTRIES } from "./navigation";

describe("getNavEntries", () => {
  it("ne garde que les entrées du portail pour un utilisateur sans supervision", () => {
    expect(
      getNavEntries({ canPortal: true, canSupervise: false }).map(
        (entry) => entry.label,
      ),
    ).toEqual(["Accueil", "Services"]);
  });

  it("garde les six entrées pour le superadmin, Configuration en dernier", () => {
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
      "Configuration",
    ]);
  });

  it("n'affiche pas Configuration sans le droit de supervision", () => {
    const labels = getNavEntries({
      canPortal: true,
      canSupervise: false,
    }).map((entry) => entry.label);

    expect(labels).not.toContain("Configuration");
  });

  it("pointe Configuration vers /configuration avec l'icône Settings", () => {
    const entry = NAV_ENTRIES.find((item) => item.id === "configuration");

    expect(entry?.href).toBe("/configuration");
    expect(entry?.icon).toBe(Settings);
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
