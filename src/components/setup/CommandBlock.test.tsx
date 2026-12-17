import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COPIED_FEEDBACK_MS, CommandBlock } from "./CommandBlock";

const COMMAND =
  "devzonectl agent install --platform https://devzone.internal --token t0k3n";

// Installe un presse-papiers simulé sur le navigateur de test.
function stubClipboard(writeText: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
}

describe("CommandBlock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("affiche la commande dans un bloc de code", () => {
    render(<CommandBlock command={COMMAND} />);

    expect(screen.getByText(COMMAND).tagName).toBe("CODE");
  });

  it("copie la commande et affiche « Copié », puis revient à « Copier »", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<CommandBlock command={COMMAND} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copier" }));
    });

    expect(writeText).toHaveBeenCalledWith(COMMAND);
    expect(screen.getByRole("button", { name: "Copié" })).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(COPIED_FEEDBACK_MS);
    });
    expect(screen.getByRole("button", { name: "Copier" })).toBeDefined();
  });

  it("signale l'échec de copie sans afficher « Copié »", async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error("refusé")));
    render(<CommandBlock command={COMMAND} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copier" }));
    });

    expect(screen.queryByRole("button", { name: "Copié" })).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("Copie impossible");
  });
});
