import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStorage } from "./memory-storage.testing";
import {
  RECENT_SERVICES_KEY,
  rememberService,
  useRecentFirst,
} from "./use-recent-services";

const SERVICES = ["Argo CD", "GitLab", "Nexus"].map((name) => ({ name }));

function order(): string[] {
  return renderHook(() => useRecentFirst(SERVICES)).result.current.map(
    ({ name }) => name,
  );
}

describe("useRecentFirst", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("keeps the order of the portal without any history", () => {
    expect(order()).toEqual(["Argo CD", "GitLab", "Nexus"]);
  });

  it("puts the last opened first, each service once", () => {
    ["Nexus", "GitLab", "Nexus"].forEach(rememberService);
    expect(order()).toEqual(["Nexus", "GitLab", "Argo CD"]);
  });

  it("ignores a service removed since, and an unreadable history", () => {
    rememberService("Harbor");
    rememberService("GitLab");
    expect(order()).toEqual(["GitLab", "Argo CD", "Nexus"]);
    window.localStorage.setItem(RECENT_SERVICES_KEY, "{broken");
    expect(order()).toEqual(["Argo CD", "GitLab", "Nexus"]);
  });

  it("works without storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
    });
    expect(() => rememberService("Nexus")).not.toThrow();
    expect(order()).toEqual(["Argo CD", "GitLab", "Nexus"]);
  });
});
