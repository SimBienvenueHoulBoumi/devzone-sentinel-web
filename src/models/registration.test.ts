import { describe, expect, it } from "vitest";
import { validateRegistration, type ClusterEnvironment } from "./index";

describe("validateRegistration", () => {
  it("accepte un nom en minuscules avec tirets, sans erreur", () => {
    expect(
      validateRegistration({ name: "devzone-dev", environment: "dev" }),
    ).toEqual({});
  });

  it("ignore les espaces en bordure du nom", () => {
    expect(
      validateRegistration({ name: "  devzone  ", environment: "recette" }),
    ).toEqual({});
  });

  it("refuse un nom vide ou composé d'espaces", () => {
    expect(
      validateRegistration({ name: "   ", environment: "dev" }).name,
    ).toBeDefined();
  });

  it.each(["Dev Zone", "devZone", "-dev", "dev-", "dev_zone", "dév"])(
    "refuse le nom « %s »",
    (name) => {
      expect(validateRegistration({ name, environment: "prod" }).name).toBe(
        "Utilisez 63 caractères au plus : minuscules, chiffres et tirets, sans tiret au début ni à la fin.",
      );
    },
  );

  it("accepte exactement 63 caractères et refuse 64", () => {
    expect(
      validateRegistration({ name: "a".repeat(63), environment: "dev" }),
    ).toEqual({});
    expect(
      validateRegistration({ name: "a".repeat(64), environment: "dev" }).name,
    ).toBeDefined();
  });

  it("refuse un environnement hors des trois valeurs du contrat", () => {
    const errors = validateRegistration({
      name: "devzone",
      environment: "staging" as ClusterEnvironment,
    });
    expect(errors.environment).toBe("Choisissez un environnement.");
    expect(errors.name).toBeUndefined();
  });
});
