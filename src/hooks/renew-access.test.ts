import { describe, expect, it } from "vitest";
import { renewalUrl } from "./renew-access";

describe("renewalUrl", () => {
  it("goes through the sign-in of the platform and comes back to the same page", () => {
    expect(renewalUrl("https://devzone.example.org/en/services?q=git")).toBe(
      "https://auth.devzone.example.org/oauth2/start?rd=https%3A%2F%2Fdevzone.example.org%2Fen%2Fservices%3Fq%3Dgit",
    );
  });

  it("keeps the port of the platform", () => {
    expect(renewalUrl("https://devzone.test:8443/")).toMatch(
      /^https:\/\/auth\.devzone\.test:8443\/oauth2\/start/,
    );
  });

  it("does nothing without sign-in in front of the console", () => {
    expect(renewalUrl("http://127.0.0.1:3000/services")).toBeNull();
  });
});
