import { describe, expect, it } from "vitest";
import { detectSystem } from "./system";

describe("detectSystem", () => {
  it.each([
    [{ userAgentData: { platform: "macOS" } }, "macos"],
    [{ platform: "MacIntel" }, "macos"],
    [{ userAgentData: { platform: "Windows" } }, "windows"],
    [{ platform: "Win32" }, "windows"],
    [{ platform: "Linux x86_64" }, "linux"],
    [{ userAgent: "Mozilla/5.0 (X11; Ubuntu; Linux x86_64)" }, "linux"],
  ] as const)("detects %o as %s", (nav, expected) => {
    expect(detectSystem(nav)).toBe(expected);
  });

  it("returns null for a phone or an unknown browser", () => {
    expect(
      detectSystem({ userAgent: "Mozilla/5.0 (Linux; Android 15)" }),
    ).toBeNull();
    expect(
      detectSystem({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)" }),
    ).toBeNull();
    expect(detectSystem({})).toBeNull();
  });
});
