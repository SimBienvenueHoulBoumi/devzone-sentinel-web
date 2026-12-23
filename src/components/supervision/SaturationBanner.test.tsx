import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { EventKind, PlatformEventRecord } from "@/models";
import { SaturationBanner } from "./SaturationBanner";
import { openSaturations } from "./event-format";
import { tp } from "@/i18n/testing";

// Événement de test : seuls le genre, le sujet et l'identifiant comptent pour la saturation.
function event(
  id: number,
  kind: EventKind,
  subject: string,
): PlatformEventRecord {
  return {
    id: String(id),
    time: new Date("2026-12-16T10:00:00Z"),
    source: "sentinel",
    kind,
    severity: kind === "saturation_start" ? "critical" : "info",
    subject,
    message: kind,
  };
}

describe("openSaturations", () => {
  it("keeps a subject while no end follows its start", () => {
    const events = [
      event(1, "saturation_start", "node-1"),
      event(2, "saturation_start", "node-2"),
      event(3, "saturation_end", "node-2"),
    ];

    expect(openSaturations(events)).toEqual(["node-1"]);
  });

  it("follows the order of the IDs, not the order received", () => {
    const events = [
      event(3, "saturation_end", "node-1"),
      event(1, "saturation_start", "node-1"),
    ];

    expect(openSaturations(events)).toEqual([]);
  });

  it("ignores the other kinds of events", () => {
    expect(openSaturations([event(1, "repair", "node-1")])).toEqual([]);
  });
});

describe("SaturationBanner", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the banner during a saturation", () => {
    render(
      <SaturationBanner events={[event(1, "saturation_start", "node-1")]} />,
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(tp("saturation.title", 1));
    expect(alert.textContent).toContain(
      tp("saturation.message", 1, { subjects: "node-1" }),
    );
  });

  it("shows nothing once the saturation is over", () => {
    const { container } = render(
      <SaturationBanner
        events={[
          event(2, "saturation_end", "node-1"),
          event(1, "saturation_start", "node-1"),
        ]}
      />,
    );

    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.textContent).toBe("");
  });
});
