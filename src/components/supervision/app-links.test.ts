import { describe, expect, it } from "vitest";
import { appDetailPath, appSubjectPath } from "./app-links";

describe("appDetailPath", () => {
  it("builds the detail page path of an application", () => {
    expect(appDetailPath("shop", "api")).toBe("/applications/shop/api");
  });
});

describe("appSubjectPath", () => {
  it("returns the path when the subject is an application", () => {
    expect(appSubjectPath("shop/api")).toBe("/applications/shop/api");
  });

  it("returns null for a node or a probe, whose subject has no slash", () => {
    expect(appSubjectPath("node-1")).toBeNull();
    expect(appSubjectPath("web")).toBeNull();
  });

  it("returns null for a malformed subject (empty before or after the slash)", () => {
    expect(appSubjectPath("/api")).toBeNull();
    expect(appSubjectPath("shop/")).toBeNull();
  });
});
