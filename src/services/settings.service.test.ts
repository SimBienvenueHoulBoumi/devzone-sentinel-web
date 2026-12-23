import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/services/http";
import {
  getActivityRetention,
  updateActivityRetention,
} from "./settings.service";

// Client simulé : chaque test fixe la réponse de GET ou de PUT.
function fakeApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    ...overrides,
  };
}

describe("getActivityRetention", () => {
  it("reads activity.retentionDays from GET /api/settings", async () => {
    const get = vi
      .fn()
      .mockResolvedValue({ activity: { retentionDays: 30 }, repair: {} });

    await expect(getActivityRetention(fakeApi({ get }))).resolves.toBe(30);
    expect(get).toHaveBeenCalledWith("/api/settings");
  });
});

describe("updateActivityRetention", () => {
  it("sends only the activity setting with PUT /api/settings", async () => {
    const put = vi.fn().mockResolvedValue({});

    await updateActivityRetention(0, fakeApi({ put }));

    expect(put).toHaveBeenCalledWith("/api/settings", {
      activity: { retentionDays: 0 },
    });
  });
});
