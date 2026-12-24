import { describe, expect, it } from "vitest";
import type { PlatformEventRecord } from "@/models";
import { saturationKey } from "./saturation-trigger";

function event(
  id: string,
  kind: PlatformEventRecord["kind"],
): PlatformEventRecord {
  return {
    id,
    time: new Date(0),
    source: "probes",
    kind,
    severity: "warning",
    subject: "node:devzone",
    message: "",
  };
}

describe("saturationKey", () => {
  it("keeps only saturation events, whatever their order", () => {
    const a = [
      event("8", "saturation_end"),
      event("9", "app_unhealthy"),
      event("7", "saturation_start"),
    ];
    const b = [event("7", "saturation_start"), event("8", "saturation_end")];
    expect(saturationKey(a)).toBe("7,8");
    expect(saturationKey(b)).toBe(saturationKey(a));
  });

  it("changes when a new saturation event arrives", () => {
    const before = [event("e1", "saturation_end")];
    expect(
      saturationKey([...before, event("e9", "saturation_start")]),
    ).not.toBe(saturationKey(before));
  });

  it("is empty without saturation events", () => {
    expect(saturationKey([event("3", "info")])).toBe("");
  });
});
