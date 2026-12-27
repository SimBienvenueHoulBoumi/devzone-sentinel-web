import { describe, expect, it } from "vitest";
import { roleLabel, validateInvitation } from "./members";

describe("validateInvitation", () => {
  it("accepts a complete invitation", () => {
    expect(
      validateInvitation({
        email: "ada@example.org",
        givenName: "Ada",
        familyName: "Lovelace",
        roles: ["portal"],
      }),
    ).toEqual({});
  });

  it("flags every missing or invalid field", () => {
    expect(
      validateInvitation({
        email: "ada@",
        givenName: " ",
        familyName: "",
        roles: [],
      }),
    ).toEqual({
      email: "members.errors.email",
      givenName: "members.errors.givenName",
      familyName: "members.errors.familyName",
      roles: "members.errors.roles",
    });
  });
});

describe("roleLabel", () => {
  it("uses the directory label, else the key", () => {
    const roles = [{ key: "portal", displayName: "Service portal" }];
    expect(roleLabel(roles, "portal")).toBe("Service portal");
    expect(roleLabel(roles, "nexus")).toBe("nexus");
  });
});
