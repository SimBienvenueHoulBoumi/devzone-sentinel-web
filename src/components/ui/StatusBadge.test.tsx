import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";
import type { StatusLevel } from "./tones";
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
    "shows the word and an icon for the level %s",
    (level, word) => {
      const { container } = render(<StatusBadge level={level} />);

      expect(screen.getByText(word)).toBeDefined();
      // L'icône est décorative (aria-hidden) : le mot porte le sens, la couleur n'est jamais seule.
      const icon = container.querySelector("svg");
      expect(icon).not.toBeNull();
      expect(icon?.getAttribute("aria-hidden")).toBe("true");
    },
  );

  it("uses a given label instead of the default label", () => {
    render(<StatusBadge level="warning" label="Custom label" />);

    expect(screen.getByText("Custom label")).toBeDefined();
  });
});

describe("StatusBadge compact", () => {
  // Petits écrans : l'icône seule à l'écran, mais le mot reste accessible.
  it("keeps the word for screen readers", () => {
    render(
      <StatusBadge level="warning" label="Attention : 1 application" compact />,
    );
    expect(screen.getByText("Attention : 1 application").className).toContain(
      "sr-only",
    );
  });
});
