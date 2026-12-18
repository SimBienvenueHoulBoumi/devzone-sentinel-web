import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/services/http";
import { getSetupStatus } from "./setup.service";

describe("getSetupStatus", () => {
  it("lit GET /api/setup et renvoie clusterConnected", async () => {
    const get = vi.fn().mockResolvedValue({ clusterConnected: false });
    const api: ApiClient = { get, post: vi.fn(), put: vi.fn() };

    expect(await getSetupStatus(api)).toEqual({ clusterConnected: false });
    expect(get).toHaveBeenCalledWith("/api/setup");
  });
});
