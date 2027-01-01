import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/provider";
import { SupervisionHeader } from "./SupervisionHeader";

it("waits for the data, even when reading it fails", async () => {
  vi.useFakeTimers();
  let fail: (error: Error) => void = () => {};
  const read = vi.fn(() => new Promise<void>((_, reject) => (fail = reject)));
  render(
    <I18nProvider locale="en">
      <SupervisionHeader title="x" updatedAt={null} onRefresh={read} />
    </I18nProvider>,
  );
  const button = screen.getByRole("button");
  fireEvent.click(button);
  await act(() => vi.advanceTimersByTimeAsync(5_000));
  expect(button.getAttribute("aria-busy")).toBe("true");
  fireEvent.click(button);
  expect(read).toHaveBeenCalledTimes(1);
  fail(new Error("down"));
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(button.getAttribute("aria-busy")).toBeNull();
  vi.useRealTimers();
});
