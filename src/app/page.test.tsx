import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("Home", () => {
  it("affiche la page minimale devzone", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", { name: "devzone", level: 1 }),
    ).toBeDefined();
    expect(screen.getByText("Portail de la plateforme devzone.")).toBeDefined();
  });
});
