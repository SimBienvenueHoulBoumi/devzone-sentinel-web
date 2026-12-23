import { describe, expect, it } from "vitest";
import { t } from "@/i18n/testing";
import type { BaseModule, ClusterProfile } from "@/models";
import {
  anyBaseRunning,
  baseBudget,
  baseStage,
  canSelect,
  formatMemory,
  moduleProgress,
} from "./base-plan";

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

const CATALOG: BaseModule[] = [
  { name: "traefik", memoryBytes: 256 * MIB },
  { name: "kyverno", memoryBytes: GIB },
  { name: "harbor", memoryBytes: 2 * GIB },
];

function profile(memoryBytes: number): ClusterProfile {
  return {
    distribution: "minikube",
    architectures: ["arm64"],
    allocatable: { cpuMillicores: 4000, memoryBytes },
    storageClasses: [],
    ingressClasses: [],
    tools: { argocd: false, certManager: false, traefik: false },
  };
}

describe("baseBudget", () => {
  it("always counts Argo CD and adds the chosen modules only", () => {
    const budget = baseBudget(
      CATALOG,
      GIB,
      new Set(["traefik"]),
      profile(4 * GIB),
    );
    expect(budget).toEqual({
      neededBytes: GIB + 256 * MIB,
      availableBytes: 4 * GIB,
      fits: true,
    });
  });

  it("reports a choice over the allocatable memory", () => {
    const budget = baseBudget(
      CATALOG,
      GIB,
      new Set(["kyverno", "harbor"]),
      profile(3 * GIB),
    );
    expect(budget.fits).toBe(false);
  });
});

describe("canSelect", () => {
  it("blocks a module that no longer fits but keeps a checked one uncheckable", () => {
    const selected = new Set(["kyverno"]);
    const small = profile(3 * GIB);
    expect(canSelect(CATALOG[0], CATALOG, GIB, selected, small)).toBe(true);
    expect(canSelect(CATALOG[2], CATALOG, GIB, selected, small)).toBe(false);
    expect(canSelect(CATALOG[1], CATALOG, GIB, selected, profile(0))).toBe(
      true,
    );
  });
});

describe("formatMemory", () => {
  it("uses GiB from 1 GiB and MiB below", () => {
    expect(formatMemory(1.5 * GIB, "en-US", t)).toBe(
      t("base.units.gib", { value: "1.5" }),
    );
    expect(formatMemory(256 * MIB, "en-US", t)).toBe(
      t("base.units.mib", { value: "256" }),
    );
  });
});

describe("moduleProgress", () => {
  it.each([
    [undefined, "waiting"],
    [{ name: "m" }, "waiting"],
    [{ name: "m", sync: "OutOfSync", health: "Progressing" }, "syncing"],
    [{ name: "m", sync: "Synced", health: "Progressing" }, "syncing"],
    [{ name: "m", sync: "Synced", health: "Healthy" }, "healthy"],
    [{ name: "m", sync: "Synced", health: "Degraded" }, "degraded"],
    [{ name: "m", health: "Missing" }, "degraded"],
  ] as const)("maps %j to %s", (status, expected) => {
    expect(moduleProgress(status)).toBe(expected);
  });
});

describe("baseStage", () => {
  it("derives the stage from the reported base", () => {
    expect(baseStage(null)).toBe("notAllowed");
    expect(baseStage({ allowed: false, modules: [] })).toBe("notAllowed");
    expect(baseStage({ allowed: true, modules: [] })).toBe("ready");
    expect(baseStage({ allowed: true, phase: "installing", modules: [] })).toBe(
      "running",
    );
    expect(baseStage({ allowed: true, phase: "applying", modules: [] })).toBe(
      "running",
    );
    expect(baseStage({ allowed: true, phase: "done", modules: [] })).toBe(
      "done",
    );
    expect(baseStage({ allowed: true, phase: "failed", modules: [] })).toBe(
      "failed",
    );
  });

  it("detects a running install on any cluster", () => {
    expect(anyBaseRunning(undefined)).toBe(false);
    expect(
      anyBaseRunning([
        { base: null },
        { base: { allowed: true, phase: "applying", modules: [] } },
      ]),
    ).toBe(true);
  });
});
