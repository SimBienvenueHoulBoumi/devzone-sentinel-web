import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, ForbiddenError, NotFoundError } from "@/services/http";
import {
  applyRepair,
  getRepairs,
  setRepairMode,
} from "@/services/repairs.service";
import { repairErrorMessage, useRepairs } from "./use-repairs";

vi.mock("@/services/repairs.service", () => ({
  getRepairs: vi.fn(),
  applyRepair: vi.fn(),
  setRepairMode: vi.fn(),
}));

const STATUS = {
  mode: "active" as const,
  agentConnected: true,
  generalFailure: null,
  problems: [],
};

describe("useRepairs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRepairs).mockResolvedValue(STATUS);
  });

  it("reads again after a write, accepted or refused", async () => {
    const { result } = renderHook(() => useRepairs());
    await waitFor(() => expect(result.current.status).toEqual(STATUS));

    vi.mocked(setRepairMode).mockResolvedValue();
    await act(async () => {
      expect(await result.current.setMode("off")).toBeNull();
    });
    expect(setRepairMode).toHaveBeenCalledWith("off");
    expect(getRepairs).toHaveBeenCalledTimes(2);

    vi.mocked(applyRepair).mockRejectedValue(new ApiError(409, "", "expired"));
    await act(async () => {
      expect(await result.current.apply("p1")).toBe("health.errors.expired");
    });
    expect(getRepairs).toHaveBeenCalledTimes(3);
    expect(result.current.busy).toBe(false);
  });

  it("tells a console without repairs from a failure", async () => {
    vi.mocked(getRepairs).mockRejectedValue(new NotFoundError());
    const { result } = renderHook(() => useRepairs());
    await waitFor(() => expect(result.current.unsupported).toBe(true));
  });

  it("translates the refusals", () => {
    expect(repairErrorMessage(new ForbiddenError())).toBe(
      "health.errors.forbidden",
    );
    expect(repairErrorMessage(new ApiError(409, "", "agent_too_old"))).toBe(
      "health.unavailable.agent_too_old",
    );
    expect(repairErrorMessage(new Error("network"))).toBe(
      "health.errors.failed",
    );
  });
});
