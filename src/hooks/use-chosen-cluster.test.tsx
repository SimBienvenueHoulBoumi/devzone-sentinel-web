import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStorage } from "./memory-storage.testing";
import { chooseCluster, useChosenClusterId } from "./use-chosen-cluster";

describe("useChosenClusterId", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("follows the choice at once, and keeps it for the next visit", () => {
    const first = renderHook(() => useChosenClusterId());
    expect(first.result.current).toBe("");
    act(() => chooseCluster("lab"));
    expect(first.result.current).toBe("lab");
    first.unmount();
    expect(renderHook(() => useChosenClusterId()).result.current).toBe("lab");
  });

  it("still works without any storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    const { result } = renderHook(() => useChosenClusterId());
    act(() => chooseCluster("lab"));
    expect(result.current).toBe("lab");
  });
});
