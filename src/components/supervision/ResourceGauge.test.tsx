import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ResourceGauge } from "./ResourceGauge";
import { t } from "@/i18n/testing";

afterEach(() => {
  cleanup();
});

describe("ResourceGauge", () => {
  it.each([
    [40, "bg-ok", "tone.ok"],
    [75, "bg-warning", "tone.warning"],
    [95, "bg-critical", "tone.critical"],
  ] as const)(
    "colours the bar like its badge at %i%%",
    (percent, fill, label) => {
      render(<ResourceGauge label="CPU" percent={percent} />);
      const bar = screen.getByRole("meter", { name: "CPU" }).firstElementChild;
      expect(bar?.classList.contains(fill)).toBe(true);
      // The word stays: the colour is never the only sign.
      expect(screen.getByText(t(label))).toBeDefined();
    },
  );
});
