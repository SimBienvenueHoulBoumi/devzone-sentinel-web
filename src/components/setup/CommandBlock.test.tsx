import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandBlock } from "./CommandBlock";
import { COPIED_FEEDBACK_MS } from "./use-copy";
import { t } from "@/i18n/testing";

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

  it("shows the command in a code block", () => {
    render(<CommandBlock command={COMMAND} />);

    expect(screen.getByText(COMMAND).tagName).toBe("CODE");
  });

  it("copies the command and shows copied, then back to copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<CommandBlock command={COMMAND} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: t("setup.copy") }));
    });

    expect(writeText).toHaveBeenCalledWith(COMMAND);
    expect(
      screen.getByRole("button", { name: t("setup.copied") }),
    ).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(COPIED_FEEDBACK_MS);
    });
    expect(screen.getByRole("button", { name: t("setup.copy") })).toBeDefined();
  });

  it("reports a copy failure without showing copied", async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error(t("topbar.deniedM"))));
    render(<CommandBlock command={COMMAND} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: t("setup.copy") }));
    });

    expect(
      screen.queryByRole("button", { name: t("setup.copied") }),
    ).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("Copie impossible");
  });
});
