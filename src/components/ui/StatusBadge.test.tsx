import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";
import { TONE_META, type StatusLevel } from "./tones";
import { t } from "@/i18n/testing";

describe("StatusBadge", () => {
  afterEach(() => {
    cleanup();
  });

  const levels: Array<[StatusLevel, string]> = [
    ["ok", t("tone.ok")],
    ["warning", t("tone.warning")],
    ["critical", t("tone.critical")],
    ["info", t("kit.information")],
    ["unknown", t("tone.unknown")],
  ];

  it.each(levels)(
    "shows the word and a shape for the level %s",
    (level, word) => {
      const { container } = render(<StatusBadge level={level} />);

      expect(screen.getByText(word)).toBeDefined();
      // La forme est décorative (aria-hidden) : le mot porte le sens, la couleur n'est jamais seule.
      expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    },
  );

  // Pourquoi : deux niveaux qui ne diffèrent que par la couleur se confondraient pour un daltonien.
  it("gives each level its own shape, colour aside", () => {
    const shapes = Object.values(TONE_META).map(({ markClass }) =>
      markClass
        .split(" ")
        .map((name) => name.replace(/^(bg|border)-[a-z]+$/, "$1"))
        .sort()
        .join(" "),
    );
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  it("uses a given label instead of the default label", () => {
    render(<StatusBadge level="warning" label="Custom label" />);

    expect(screen.getByText("Custom label")).toBeDefined();
  });
});

describe("StatusBadge busy", () => {
  it("turns while the work goes on, and keeps its word", () => {
    const { container } = render(
      <StatusBadge level="info" label="In progress" busy />,
    );
    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.getByText("In progress")).not.toBeNull();
  });
});

describe("StatusBadge compact", () => {
  // Petits écrans : l'icône seule à l'écran, mais le mot reste accessible.
  it("keeps the word for screen readers", () => {
    render(
      <StatusBadge level="warning" label="Warning: 1 application" compact />,
    );
    expect(screen.getByText("Warning: 1 application").className).toContain(
      "sr-only",
    );
  });
});
