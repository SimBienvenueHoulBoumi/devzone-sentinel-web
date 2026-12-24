import { describe, expect, it } from "vitest";
import { isBaseReady } from "./bootstrap";

describe("isBaseReady", () => {
  const healthy = { name: "nexus", sync: "Synced", health: "Healthy" };
  it("waits for every module to be operational", () => {
    expect(isBaseReady(null)).toBe(false);
    expect(isBaseReady({ allowed: true, modules: [] })).toBe(false);
    expect(
      isBaseReady({
        allowed: true,
        phase: "done",
        modules: [{ ...healthy, health: "Progressing" }],
      }),
    ).toBe(false);
    expect(
      isBaseReady({
        allowed: true,
        phase: "done",
        modules: [
          healthy,
          { name: "traefik", sync: "External", health: "Healthy" },
        ],
      }),
    ).toBe(true);
    expect(isBaseReady({ allowed: true, modules: [healthy] })).toBe(true);
    expect(
      isBaseReady({ allowed: true, phase: "failed", modules: [healthy] }),
    ).toBe(false);
  });
});
