import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Modal } from "./Modal";
import { t } from "@/i18n/testing";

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
        title={t("kit.tabDetail")}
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

  it("exposes a modal dialog linked to its title", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    const dialog = screen.getByRole("dialog", { name: t("kit.tabDetail") });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
  });

  it("puts the focus inside the box on open", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    expect(screen.getByRole("button", { name: t("common.close") })).toBe(
      document.activeElement,
    );
  });

  it("loops the focus with Tab and Shift+Tab without leaving the box", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));
    const dernier = screen.getByRole("button", { name: "Dernier" });
    const fermer = screen.getByRole("button", { name: t("common.close") });

    dernier.focus();
    fireEvent.keyDown(dernier, { key: "Tab" });
    expect(document.activeElement).toBe(fermer);

    fireEvent.keyDown(fermer, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(dernier);
  });

  it("closes with Escape and calls onClose", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    fireEvent.keyDown(screen.getByRole("button", { name: "Premier" }), {
      key: "Escape",
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes with the Close button", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir" }));

    fireEvent.click(screen.getByRole("button", { name: t("common.close") }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("gives the focus back to the original element on close", () => {
    render(<Harness />);
    const ouvrir = screen.getByRole("button", { name: "Ouvrir" });
    // Le déclencheur doit avoir le focus avant l'ouverture, comme avec un vrai clavier.
    ouvrir.focus();
    fireEvent.click(ouvrir);

    fireEvent.click(screen.getByRole("button", { name: t("common.close") }));

    expect(document.activeElement).toBe(ouvrir);
  });
});
