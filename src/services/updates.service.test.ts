import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/services/http";
import { applyUpdates, getUpdates } from "./updates.service";

function fakeApi(): ApiClient {
  return {
    get: vi.fn().mockResolvedValue({ available: true }),
    post: vi.fn().mockResolvedValue({ agents: 1, web: false, console: true }),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  } as unknown as ApiClient;
}

describe("updates service", () => {
  it("reads the versions from /api/updates", async () => {
    const api = fakeApi();
    await expect(getUpdates(api)).resolves.toEqual({ available: true });
    expect(api.get).toHaveBeenCalledWith("/api/updates");
  });

  it("starts the update with a POST", async () => {
    const api = fakeApi();
    await expect(applyUpdates(api)).resolves.toEqual({
      agents: 1,
      web: false,
      console: true,
    });
    expect(api.post).toHaveBeenCalledWith("/api/updates", {});
  });
});
