import { describe, expect, it } from "vitest";
import { kindLabel, severityLevel } from "./event-format";

describe("event-format", () => {
  it("labels every kind the console emits", () => {
    for (const kind of [
      "saturation_start",
      "saturation_end",
      "app_unhealthy",
      "app_recovered",
      "repair",
      "info",
      "deployment",
      "settings",
      "cluster",
      "node_pressure_start",
      "node_pressure_end",
      "oom_kill",
      "eviction",
    ]) {
      expect(kindLabel(kind)).toBe(`events.kinds.${kind}`);
    }
  });

  it("falls back for a kind or a severity it does not know", () => {
    expect(kindLabel("upcoming_kind")).toBe("events.kinds.unknown");
    expect(severityLevel("upcoming")).toBe("info");
    expect(severityLevel("critical")).toBe("critical");
  });
});
