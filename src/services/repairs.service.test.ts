import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/services/http";
import { applyRepair, getRepairs, setRepairMode } from "./repairs.service";

function fakeApi(): ApiClient {
  return {
    get: vi.fn().mockResolvedValue({ mode: "active" }),
    post: vi.fn().mockResolvedValue({ id: "a b" }),
    put: vi.fn().mockResolvedValue({}),
    patch: vi.fn(),
    delete: vi.fn(),
  } as unknown as ApiClient;
}

describe("repairs service", () => {
  it("reads the incidents from /api/repairs", async () => {
    const api = fakeApi();
    await expect(getRepairs(api)).resolves.toEqual({ mode: "active" });
    expect(api.get).toHaveBeenCalledWith("/api/repairs");
  });

  it("accepts the action of one incident", async () => {
    const api = fakeApi();
    await applyRepair("a b", api);
    expect(api.post).toHaveBeenCalledWith("/api/repairs/a%20b/apply", {});
  });

  it("sends the mode alone, so that no other setting changes", async () => {
    const api = fakeApi();
    await setRepairMode("off", api);
    expect(api.put).toHaveBeenCalledWith("/api/settings", {
      repair: { mode: "off" },
    });
  });
});
