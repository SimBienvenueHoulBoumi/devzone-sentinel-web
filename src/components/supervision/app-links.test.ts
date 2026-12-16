import { describe, expect, it } from "vitest";
import { appDetailPath, appSubjectPath } from "./app-links";

describe("appDetailPath", () => {
  it("construit le chemin de la page de détail d'une application", () => {
    expect(appDetailPath("shop", "api")).toBe(
      "/supervision/applications/shop/api",
    );
  });
});

describe("appSubjectPath", () => {
  it("renvoie le chemin quand le sujet désigne une application", () => {
    expect(appSubjectPath("shop/api")).toBe(
      "/supervision/applications/shop/api",
    );
  });

  it("renvoie null pour un nœud ou une sonde, dont le sujet n'a pas de « / »", () => {
    expect(appSubjectPath("node-1")).toBeNull();
    expect(appSubjectPath("web")).toBeNull();
  });

  it("renvoie null pour un sujet mal formé (vide avant ou après le « / »)", () => {
    expect(appSubjectPath("/api")).toBeNull();
    expect(appSubjectPath("shop/")).toBeNull();
  });
});
