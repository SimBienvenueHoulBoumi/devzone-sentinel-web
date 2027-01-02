import { describe, expect, it } from "vitest";
import { t } from "@/i18n/testing";
import type { BaseModule, ClusterProfile } from "@/models";
import {
  anyBaseRunning,
  baseBudget,
  baseStage,
  canSelect,
  formatMemory,
  isStarting,
  isValidDomain,
  moduleProgress,
  needsDomain,
  needsIssuer,
  sharingModules,
  withDependencies,
  withoutDependents,
} from "./base-plan";

const ALONE = new Set<string>();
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
      ALONE,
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
      ALONE,
    );
    expect(budget.fits).toBe(false);
  });
});

describe("sharingModules", () => {
  const catalog: BaseModule[] = [
    { name: "nexus", memoryBytes: 3 * GIB, canSleep: true },
    { name: "monitoring", memoryBytes: 2 * GIB },
    { name: "gitlab", memoryBytes: 4 * GIB, canSleep: true },
  ];
  const status = (name: string, rest: object) => ({
    name,
    canSleep: true,
    ...rest,
  });
  const memory = { automatic: true, limit: 70 };

  it.each([
    [
      "both have a delay",
      [status("gitlab", { idleAfter: 60 }), status("nexus", { idleAfter: 60 })],
      undefined,
      6,
    ],
    [
      "one is set to never sleep",
      [status("gitlab", { idleAfter: 0 }), status("nexus", { idleAfter: 60 })],
      memory,
      9,
    ],
    ["new services, automatic management", [], memory, 6],
    [
      "new services, no automatic management",
      [],
      { ...memory, automatic: false },
      9,
    ],
    [
      "the agent does not know the delay",
      [status("gitlab", {}), status("nexus", {})],
      undefined,
      9,
    ],
  ])("counts once what sleeps in turn: %s", (_, modules, policy, expected) => {
    const sharing = sharingModules(catalog, {
      allowed: true,
      modules,
      memory: policy,
    });
    const all = new Set(catalog.map(({ name }) => name));
    expect(
      baseBudget(catalog, GIB, all, profile(7 * GIB), sharing),
    ).toMatchObject({
      neededBytes: (1 + expected) * GIB,
      fits: expected === 6,
    });
  });
});

describe("canSelect", () => {
  it("blocks a module that no longer fits but keeps a checked one uncheckable", () => {
    const selected = new Set(["kyverno"]);
    const small = profile(3 * GIB);
    expect(canSelect(CATALOG[0], CATALOG, GIB, selected, small, ALONE)).toBe(
      true,
    );
    expect(canSelect(CATALOG[2], CATALOG, GIB, selected, small, ALONE)).toBe(
      false,
    );
    expect(
      canSelect(CATALOG[1], CATALOG, GIB, selected, profile(0), ALONE),
    ).toBe(true);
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
    [{ name: "m", sync: "External", health: "Healthy" }, "healthy"],
    [{ name: "m", sync: "Synced", health: "Degraded" }, "degraded"],
    [{ name: "m", health: "Missing" }, "degraded"],
    [{ name: "m", sync: "Synced", health: "Healthy", asleep: true }, "asleep"],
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
    const service = (step: "copying" | "failed") => [
      {
        base: {
          allowed: true,
          modules: [{ name: "gitlab", update: { step } }],
        },
      },
    ];
    expect(anyBaseRunning(service("copying"))).toBe(true);
    expect(anyBaseRunning(service("failed"))).toBe(false);
    expect(
      anyBaseRunning([
        { base: null },
        { base: { allowed: true, phase: "applying", modules: [] } },
      ]),
    ).toBe(true);
  });
});

describe("isStarting", () => {
  it.each([
    [{ name: "kafka" }, true],
    [{ name: "kafka", sync: "Synced", health: "Progressing" }, true],
    [{ name: "kafka", sync: "Synced", health: "Healthy" }, false],
    // A drift from the wanted settings does not stop a running service.
    [{ name: "kafka", sync: "OutOfSync", health: "Healthy" }, false],
    [{ name: "kafka", sync: "Synced", health: "Degraded" }, false],
    [{ name: "kafka", sync: "Synced", health: "Healthy", asleep: true }, false],
  ])("%j: %s", (status, starting) => {
    expect(isStarting(status)).toBe(starting);
  });
});

const WITH_DEPS: BaseModule[] = [
  { name: "traefik", memoryBytes: 1, requires: [] },
  { name: "cloudnative-pg", memoryBytes: 1, requires: [] },
  {
    name: "zitadel",
    memoryBytes: 1,
    requires: ["traefik", "cloudnative-pg"],
    needsDomain: true,
  },
  { name: "nexus", memoryBytes: 1, requires: ["traefik"], needsDomain: true },
];

describe("module dependencies", () => {
  it("checks the dependencies of a module", () => {
    expect(
      [...withDependencies("zitadel", WITH_DEPS, new Set())].sort(),
    ).toEqual(["cloudnative-pg", "traefik", "zitadel"]);
  });

  it("unchecks the modules that need a dependency", () => {
    const all = new Set(["traefik", "cloudnative-pg", "zitadel", "nexus"]);
    expect([...withoutDependents("traefik", WITH_DEPS, all)]).toEqual([
      "cloudnative-pg",
    ]);
    expect(
      [...withoutDependents("cloudnative-pg", WITH_DEPS, all)].sort(),
    ).toEqual(["nexus", "traefik"]);
  });

  it("counts the dependencies in the memory budget", () => {
    const profile = {
      allocatable: { cpuMillicores: 1, memoryBytes: 3 },
    } as ClusterProfile;
    // Argo CD (1) + zitadel and its two dependencies (3) exceed 3.
    expect(
      canSelect(WITH_DEPS[2], WITH_DEPS, 1, new Set(), profile, ALONE),
    ).toBe(false);
    expect(
      canSelect(WITH_DEPS[3], WITH_DEPS, 1, new Set(), profile, ALONE),
    ).toBe(true);
  });

  it("asks for a domain only for modules that publish an address", () => {
    expect(needsDomain(WITH_DEPS, new Set(["traefik"]))).toBe(false);
    expect(needsDomain(WITH_DEPS, new Set(["traefik", "nexus"]))).toBe(true);
  });
});

describe("isValidDomain", () => {
  it.each([
    ["devzone.example.org", true],
    ["a.b", true],
    ["localhost", false],
    ["Devzone.example.org", false],
    ["-bad.example.org", false],
    ["devzone..org", false],
    ["devzone.example.org.", false],
  ])("%s → %s", (domain, valid) => {
    expect(isValidDomain(domain)).toBe(valid);
  });
});

describe("needsIssuer", () => {
  const CATALOG = [
    { name: "cert-manager", memoryBytes: 1 },
    {
      name: "sso",
      memoryBytes: 1,
      requires: ["cert-manager"],
      needsIssuer: true,
    },
  ];
  it("is true only when a chosen module requires the self-signed issuer", () => {
    expect(needsIssuer(CATALOG, new Set(["cert-manager"]))).toBe(false);
    expect(needsIssuer(CATALOG, new Set(["cert-manager", "sso"]))).toBe(true);
  });
});
