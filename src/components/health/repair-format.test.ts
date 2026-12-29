import { describe, expect, it } from "vitest";
import type { RepairAttempt, RepairProblem } from "@/models/repairs";
import {
  actionEffect,
  actionLabel,
  canApply,
  causeLabel,
  historyResult,
  problemProgress,
} from "./repair-format";

function problem(change: Partial<RepairProblem> = {}): RepairProblem {
  return {
    id: "p1",
    kind: "Deployment",
    namespace: "shop",
    name: "cart",
    cause: "crash",
    reason: "CrashLoopBackOff",
    startedAt: "2026-12-28T20:00:00Z",
    recovering: false,
    action: "Restart",
    decision: "automatic",
    ...change,
  };
}
const attempt = (change: Partial<RepairAttempt> = {}): RepairAttempt => ({
  action: "Restart",
  author: "automatic",
  at: "2026-12-28T20:10:00Z",
  state: "running",
  ...change,
});

describe("problemProgress", () => {
  it.each([
    ["running", problem({ attempt: attempt(), recovering: true }), "active"],
    ["recovering", problem({ recovering: true }), "active"],
    [
      "not_repaired",
      problem({ attempt: attempt({ state: "not_repaired" }) }),
      "active",
    ],
    [
      "alert_only",
      problem({ action: undefined, decision: "alert_only" }),
      "active",
    ],
    ["unavailable", problem({ unavailable: "agent_too_old" }), "off"],
    ["off", problem(), "off"],
    ["approval", problem({ decision: "approval" }), "active"],
    ["held", problem({ held: "general_failure" }), "active"],
    ["automatic", problem(), "active"],
    ["simulation", problem(), "dry-run"],
  ] as const)("says %s", (expected, item, mode) => {
    expect(problemProgress(item, mode).labelKey).toBe(
      `health.progress.${expected}`,
    );
  });
});

describe("details", () => {
  it("tells what is left to do for a full disk", () => {
    const disk = { action: undefined, decision: "alert_only" as const };
    expect(
      problemProgress(problem({ ...disk, cause: "disk_full" }), "active")
        .detailKey,
    ).toBe("health.manual.disk_full");
    expect(
      problemProgress(problem({ ...disk, cause: "image_missing" }), "active")
        .detailKey,
    ).toBeUndefined();
  });

  it("translates a known refusal and leaves any other reason as it is", () => {
    const refused = (reason: string) =>
      problemProgress(
        problem({ attempt: attempt({ state: "refused", reason }) }),
        "active",
      ).detailKey;
    expect(refused("repair unavailable: limit_reached")).toBe(
      "health.unavailable.limit_reached",
    );
    expect(refused("0 of 1 replicas ready")).toBeUndefined();
  });
});

describe("canApply", () => {
  it("offers the action in simulation and in automatic mode, never when paused", () => {
    expect(canApply(problem(), "dry-run")).toBe(true);
    expect(canApply(problem(), "active")).toBe(true);
    expect(canApply(problem(), "off")).toBe(false);
  });

  it("refuses what the API would refuse", () => {
    for (const change of [
      { action: undefined },
      { decision: "alert_only" as const },
      { unavailable: "agent_too_old" },
      { recovering: true },
      { attempt: attempt() },
      { attempt: attempt({ author: "ada", state: "not_repaired" }) },
    ]) {
      expect(canApply(problem(change), "active"), JSON.stringify(change)).toBe(
        false,
      );
    }
  });

  it("allows one action by hand after an automatic one without effect", () => {
    expect(
      canApply(
        problem({ attempt: attempt({ state: "not_repaired" }) }),
        "active",
      ),
    ).toBe(true);
  });
});

describe("labels", () => {
  it("falls back on a readable label for an unknown value", () => {
    expect(causeLabel("flood")).toBe("health.causes.unknown");
    expect(actionLabel("Dance")).toBe("health.actions.unknown");
    expect(actionEffect("Dance")).toBe("health.effects.unknown");
  });

  it("splits a result and its detail", () => {
    expect(historyResult("not_repaired: still failing: yes")).toEqual({
      level: "critical",
      labelKey: "health.results.not_repaired",
      detail: "still failing: yes",
    });
    expect(historyResult("ok").labelKey).toBe("health.results.started");
    expect(historyResult("odd")).toMatchObject({
      level: "unknown",
      detail: "odd",
    });
  });
});
