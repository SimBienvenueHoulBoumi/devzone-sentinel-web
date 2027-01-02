import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { chooseCluster, useChosenClusterId } from "./use-chosen-cluster";

describe("useChosenClusterId", () => {
  afterEach(() => {
    cleanup();
    chooseCluster("");
  });

  it("follows the choice at once, and keeps it for the next visit", () => {
    const first = renderHook(() => useChosenClusterId());
    expect(first.result.current).toBe("");
    act(() => chooseCluster("lab"));
    expect(first.result.current).toBe("lab");
    first.unmount();
    expect(renderHook(() => useChosenClusterId()).result.current).toBe("lab");
  });

  it("goes back to the cluster of the console", () => {
    const { result } = renderHook(() => useChosenClusterId());
    act(() => chooseCluster("lab"));
    act(() => chooseCluster(""));
    expect(result.current).toBe("");
    expect(document.cookie).not.toContain("devzone.cluster");
  });

  it("sees the choice made in another tab when it comes back", () => {
    const { result } = renderHook(() => useChosenClusterId());
    document.cookie = "devzone.cluster=paris; path=/";
    act(() => window.dispatchEvent(new Event("focus")));
    expect(result.current).toBe("paris");
  });
});
