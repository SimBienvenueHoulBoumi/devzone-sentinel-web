import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SIDENAV_STORAGE_KEY,
  useSidenavCollapsed,
} from "./use-sidenav-collapsed";

// Stockage en mémoire : l'environnement de test n'expose pas toujours localStorage.
function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => values.clear(),
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    get length() {
      return values.size;
    },
  };
}

describe("useSidenavCollapsed", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("starts expanded without a saved preference", () => {
    const { result } = renderHook(() => useSidenavCollapsed());

    expect(result.current[0]).toBe(false);
  });

  it("saves the collapsed state and finds it again on the next mount", () => {
    const first = renderHook(() => useSidenavCollapsed());
    act(() => {
      first.result.current[1]();
    });

    expect(first.result.current[0]).toBe(true);
    expect(window.localStorage.getItem(SIDENAV_STORAGE_KEY)).toBe("1");
    first.unmount();

    const second = renderHook(() => useSidenavCollapsed());
    expect(second.result.current[0]).toBe(true);
  });
});
