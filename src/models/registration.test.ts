import { describe, expect, it } from "vitest";
import { validateRegistration, type ClusterEnvironment } from "./index";

describe("validateRegistration", () => {
  it("accepts a lowercase name with hyphens, without error", () => {
    expect(
      validateRegistration({ name: "devzone-dev", environment: "dev" }),
    ).toEqual({});
  });

  it("ignores spaces around the name", () => {
    expect(
      validateRegistration({ name: "  devzone  ", environment: "recette" }),
    ).toEqual({});
  });

  it("refuses an empty or blank name", () => {
    expect(
      validateRegistration({ name: "   ", environment: "dev" }).name,
    ).toBeDefined();
  });

  it.each(["Dev Zone", "devZone", "-dev", "dev-", "dev_zone", "dév"])(
    "refuses the name “%s”",
    (name) => {
      expect(validateRegistration({ name, environment: "prod" }).name).toBe(
        "registration.errors.nameFormat",
      );
    },
  );

  it("accepts exactly 63 characters and refuses 64", () => {
    expect(
      validateRegistration({ name: "a".repeat(63), environment: "dev" }),
    ).toEqual({});
    expect(
      validateRegistration({ name: "a".repeat(64), environment: "dev" }).name,
    ).toBeDefined();
  });

  it("refuses an environment outside the three contract values", () => {
    const errors = validateRegistration({
      name: "devzone",
      environment: "staging" as ClusterEnvironment,
    });
    expect(errors.environment).toBe("registration.errors.environmentRequired");
    expect(errors.name).toBeUndefined();
  });
});
