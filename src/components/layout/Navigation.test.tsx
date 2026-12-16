import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Navigation } from "./Navigation";

describe("Navigation", () => {
  afterEach(() => {
    cleanup();
  });

  it("affiche le lien Supervision quand canSupervise est vrai", () => {
    render(<Navigation canSupervise />);

    const nav = screen.getByRole("navigation", {
      name: "Navigation principale",
    });
    expect(
      within(nav).getByRole("link", { name: "Supervision" }),
    ).toBeDefined();
    expect(
      within(nav).getByRole("link", { name: "Portail" }).getAttribute("href"),
    ).toBe("/");
  });

  it("masque le lien Supervision quand canSupervise est faux", () => {
    render(<Navigation canSupervise={false} />);

    expect(screen.queryByRole("link", { name: "Supervision" })).toBeNull();
    expect(screen.getByRole("link", { name: "Portail" })).toBeDefined();
  });
});
