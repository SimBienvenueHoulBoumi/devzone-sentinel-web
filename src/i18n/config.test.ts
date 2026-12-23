import { describe, expect, it } from "vitest";
import { resolveLocale, visiblePath } from "./config";

describe("visiblePath", () => {
  it("drops the internal language segment", () => {
    expect(visiblePath("/fr/activite")).toBe("/activite");
    expect(visiblePath("/en")).toBe("/");
  });

  it("keeps a path without a language segment", () => {
    expect(visiblePath("/applications/fr/api")).toBe("/applications/fr/api");
    expect(visiblePath("/")).toBe("/");
  });
});

describe("resolveLocale", () => {
  it("falls back to the default language for an unknown value", () => {
    expect(resolveLocale("de")).toBe("fr");
    expect(resolveLocale(undefined)).toBe("fr");
    expect(resolveLocale("en")).toBe("en");
  });
});
