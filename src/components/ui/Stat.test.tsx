import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Stat } from "./Stat";

describe("Stat", () => {
  afterEach(() => {
    cleanup();
  });

  it("affiche le libellé et la valeur", () => {
    render(<Stat label="Erreurs" value={0} />);

    expect(screen.getByText("Erreurs")).toBeDefined();
    expect(screen.getByText("0")).toBeDefined();
  });

  it("ajoute le texte complémentaire en sr-only sans l'afficher", () => {
    render(
      <Stat
        label="Santé"
        value="3/5"
        srDescription="applications en bon état"
      />,
    );

    expect(screen.getByText("applications en bon état").className).toContain(
      "sr-only",
    );
  });

  it("met la valeur en critique avec une icône décorative", () => {
    const { container } = render(<Stat label="Erreurs" value={2} critical />);

    expect(screen.getByText("2").className).toContain("text-critical");
    const icon = container.querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
  });

  it("n'ajoute ni icône ni couleur critique par défaut", () => {
    const { container } = render(<Stat label="Erreurs" value={0} />);

    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByText("0").className).not.toContain("text-critical");
  });
});
