import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Modal } from "./Modal";

// Montage réel : un déclencheur ouvre la modale, pour vérifier le retour du focus.
function Harness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir
      </button>
      <Modal
        open={open}
        title="Détail"
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
      >
        <button type="button">Premier</button>
        <button type="button">Dernier</button>
      </Modal>
    </>
  );
}

describe("Modal", () => {
  afterEach(() => {
    cleanup();
  });

  it("expose un dialogue modal relié à son titre", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    const dialog = screen.getByRole("dialog", { name: "Détail" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
  });

  it("place le focus dans la boîte à l'ouverture", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    expect(screen.getByRole("button", { name: "Fermer" })).toBe(
      document.activeElement,
    );
  });

  it("boucle le focus avec Tab et Maj+Tab sans sortir de la boîte", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));
    const dernier = screen.getByRole("button", { name: "Dernier" });
    const fermer = screen.getByRole("button", { name: "Fermer" });

    dernier.focus();
    fireEvent.keyDown(dernier, { key: "Tab" });
    expect(document.activeElement).toBe(fermer);

    fireEvent.keyDown(fermer, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(dernier);
  });

  it("se ferme avec Échap et appelle onClose", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    fireEvent.keyDown(screen.getByRole("button", { name: "Premier" }), {
      key: "Escape",
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("se ferme avec le bouton Fermer", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("rend le focus à l'élément d'origine à la fermeture", () => {
    render(<Harness />);
    const ouvrir = screen.getByRole("button", { name: "Ouvrir" });
    // Le déclencheur doit avoir le focus avant l'ouverture, comme avec un vrai clavier.
    ouvrir.focus();
    fireEvent.click(ouvrir);

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));

    expect(document.activeElement).toBe(ouvrir);
  });
});
