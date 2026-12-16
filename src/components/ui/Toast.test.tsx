import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTO_DISMISS_MS, ToastProvider, useToast } from "./Toast";

// Déclencheurs de notifications, pour piloter la pile depuis le test.
function Triggers() {
  const { notify } = useToast();
  return (
    <>
      <button
        type="button"
        onClick={() => notify({ tone: "ok", title: "Enregistré" })}
      >
        Succès
      </button>
      <button
        type="button"
        onClick={() =>
          notify({ tone: "critical", title: "Échec", message: "Détail" })
        }
      >
        Erreur
      </button>
    </>
  );
}

describe("ToastProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("fait disparaître seul un succès après le délai", () => {
    render(
      <ToastProvider>
        <Triggers />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Succès" }));
    expect(screen.getByText("Enregistré")).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(AUTO_DISMISS_MS + 10);
    });

    expect(screen.queryByText("Enregistré")).toBeNull();
  });

  it("garde une erreur tant qu'elle n'est pas fermée", () => {
    render(
      <ToastProvider>
        <Triggers />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Erreur" }));

    act(() => {
      vi.advanceTimersByTime(AUTO_DISMISS_MS * 10);
    });
    expect(screen.getByText("Échec")).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: "Fermer la notification" }),
    );
    expect(screen.queryByText("Échec")).toBeNull();
  });

  it("annonce une erreur comme alerte et un succès comme statut", () => {
    render(
      <ToastProvider>
        <Triggers />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Succès" }));
    fireEvent.click(screen.getByRole("button", { name: "Erreur" }));

    expect(screen.getByRole("alert").textContent).toContain("Échec");
    expect(screen.getByRole("status").textContent).toContain("Enregistré");
  });
});
