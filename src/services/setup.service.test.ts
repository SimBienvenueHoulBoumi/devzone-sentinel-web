import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/services/http";
import { getSetupStatus } from "./setup.service";

describe("getSetupStatus", () => {
  it("reads GET /api/setup and returns clusterConnected", async () => {
    const get = vi.fn().mockResolvedValue({ clusterConnected: false });
    const api: ApiClient = {
      get,
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };

    expect(await getSetupStatus(api)).toEqual({ clusterConnected: false });
    expect(get).toHaveBeenCalledWith("/api/setup");
  });
});
