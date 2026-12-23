import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTO_DISMISS_MS, ToastProvider, useToast } from "./Toast";
import { t } from "@/i18n/testing";

// Déclencheurs de notifications, pour piloter la pile depuis le test.
function Triggers() {
  const { notify } = useToast();
  return (
    <>
      <button
        type="button"
        onClick={() => notify({ tone: "ok", title: t("kit.saved") })}
      >
        Succès
      </button>
      <button
        type="button"
        onClick={() =>
          notify({
            tone: "critical",
            title: t("kit.failure"),
            message: t("kit.tabDetail"),
          })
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

  it("removes a success on its own after the delay", () => {
    render(
      <ToastProvider>
        <Triggers />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: t("kit.success") }));
    expect(screen.getByText(t("kit.saved"))).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(AUTO_DISMISS_MS + 10);
    });

    expect(screen.queryByText(t("kit.saved"))).toBeNull();
  });

  it("keeps an error until it is closed", () => {
    render(
      <ToastProvider>
        <Triggers />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: t("kit.error") }));

    act(() => {
      vi.advanceTimersByTime(AUTO_DISMISS_MS * 10);
    });
    expect(screen.getByText(t("kit.failure"))).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: t("common.closeNotification") }),
    );
    expect(screen.queryByText(t("kit.failure"))).toBeNull();
  });

  it("announces an error as an alert and a success as a status", () => {
    render(
      <ToastProvider>
        <Triggers />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: t("kit.success") }));
    fireEvent.click(screen.getByRole("button", { name: t("kit.error") }));

    expect(screen.getByRole("alert").textContent).toContain(t("kit.failure"));
    expect(screen.getByRole("status").textContent).toContain(t("kit.saved"));
  });
});
