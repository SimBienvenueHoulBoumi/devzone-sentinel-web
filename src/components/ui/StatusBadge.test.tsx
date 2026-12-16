import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";
import type { StatusLevel } from "./tones";

describe("StatusBadge", () => {
  afterEach(() => {
    cleanup();
  });

  const levels: Array<[StatusLevel, string]> = [
    ["ok", "Sain"],
    ["warning", "Attention"],
    ["critical", "Critique"],
    ["info", "Information"],
    ["unknown", "Inconnu"],
  ];

  it.each(levels)(
    "affiche le mot et une icône pour le niveau %s",
    (level, word) => {
      const { container } = render(<StatusBadge level={level} />);

      expect(screen.getByText(word)).toBeDefined();
      // L'icône est décorative (aria-hidden) : le mot porte le sens, la couleur n'est jamais seule.
      const icon = container.querySelector("svg");
      expect(icon).not.toBeNull();
      expect(icon?.getAttribute("aria-hidden")).toBe("true");
    },
  );

  it("utilise un libellé fourni à la place du libellé par défaut", () => {
    render(
      <StatusBadge
        level="warning"
        label="Plateforme dégradée (1/9 en défaut)"
      />,
    );

    expect(
      screen.getByText("Plateforme dégradée (1/9 en défaut)"),
    ).toBeDefined();
  });
});

describe("StatusBadge compact", () => {
  // Petits écrans : l'icône seule à l'écran, mais le mot reste accessible.
  it("garde le mot pour les lecteurs d'écran", () => {
    render(
      <StatusBadge level="warning" label="Attention : 1 application" compact />,
    );
    expect(screen.getByText("Attention : 1 application").className).toContain(
      "sr-only",
    );
  });
});
