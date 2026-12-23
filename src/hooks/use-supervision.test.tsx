import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/services/http";
import { REFRESH_INTERVAL_MS, useSupervision } from "./use-supervision";

// Fixe la visibilité de l'onglet et notifie le changement, comme le navigateur le fait.
function setVisibility(state: "visible" | "hidden"): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

// Laisse passer le temps simulé et les promesses en attente, dans un act pour React.
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useSupervision", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility("visible");
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("loads on mount then refreshes every 15 s", async () => {
    const load = vi.fn().mockResolvedValue(["a"]);
    const { result } = renderHook(() => useSupervision(load));

    await advance(0);
    expect(result.current.data).toEqual(["a"]);
    expect(load).toHaveBeenCalledTimes(1);

    await advance(REFRESH_INTERVAL_MS);
    expect(load).toHaveBeenCalledTimes(2);
    expect(result.current.updatedAt).toBeInstanceOf(Date);
  });

  it("pauses when the tab is hidden and resumes on return", async () => {
    const load = vi.fn().mockResolvedValue("ok");
    renderHook(() => useSupervision(load));
    await advance(0);

    setVisibility("hidden");
    await advance(REFRESH_INTERVAL_MS * 3);
    expect(load).toHaveBeenCalledTimes(1);

    setVisibility("visible");
    await advance(0);
    // Le retour de l'onglet rafraîchit tout de suite, puis le minuteur repart.
    expect(load).toHaveBeenCalledTimes(2);
    await advance(REFRESH_INTERVAL_MS);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("keeps the latest data on a transient error", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce(["premier"])
      .mockRejectedValueOnce(new Error("network down"));
    const { result } = renderHook(() => useSupervision(load));
    await advance(0);
    const firstUpdate = result.current.updatedAt;

    await advance(REFRESH_INTERVAL_MS);

    expect(result.current.data).toEqual(["premier"]);
    expect(result.current.error?.message).toBe("network down");
    expect(result.current.updatedAt).toBe(firstUpdate);
    expect(result.current.forbidden).toBe(false);
  });

  it("clears the error as soon as a load succeeds again", async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error("panne"))
      .mockResolvedValue("recovered");
    const { result } = renderHook(() => useSupervision(load));
    await advance(0);
    expect(result.current.error).not.toBeNull();

    await advance(REFRESH_INTERVAL_MS);

    expect(result.current.error).toBeNull();
    expect(result.current.data).toBe("recovered");
  });

  it("stops on a 403 and switches to access denied", async () => {
    const load = vi.fn().mockRejectedValue(new ForbiddenError());
    const { result } = renderHook(() => useSupervision(load));
    await advance(0);

    expect(result.current.forbidden).toBe(true);
    expect(result.current.loading).toBe(false);

    await advance(REFRESH_INTERVAL_MS * 4);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("exposes refresh for an immediate refresh", async () => {
    const load = vi.fn().mockResolvedValue(1);
    const { result } = renderHook(() => useSupervision(load));
    await advance(0);

    act(() => {
      result.current.refresh();
    });
    await advance(0);

    expect(load).toHaveBeenCalledTimes(2);
  });

  it("stops the timer on unmount", async () => {
    const load = vi.fn().mockResolvedValue(1);
    const { unmount } = renderHook(() => useSupervision(load));
    await advance(0);

    unmount();
    await advance(REFRESH_INTERVAL_MS * 2);

    expect(load).toHaveBeenCalledTimes(1);
  });
});
