import { describe, expect, it } from "vitest";
import type { BaseModule, ClusterBase, ClusterProfile } from "@/models";
import { installRequest, serviceOffers } from "./service-offer";

const GIB = 1024 ** 3;

function entry(name: string, gib: number, requires: string[] = []): BaseModule {
  const service = ["nexus", "gitlab", "harbor"].includes(name);
  return {
    name,
    memoryBytes: gib * GIB,
    requires,
    needsDomain: true,
    service,
    offered: service && name !== "harbor",
  };
}

const CATALOG = [
  entry("traefik", 1),
  entry("cert-manager", 1),
  entry("cloudnative-pg", 1),
  entry("nexus", 3, ["traefik"]),
  entry("gitlab", 6, ["traefik", "cloudnative-pg"]),
];
const BOOTSTRAP = { catalog: CATALOG, argocdMemoryBytes: GIB, request: null };

function base(...modules: ClusterBase["modules"]): ClusterBase {
  return { allowed: true, phase: "done", modules };
}

function profile(gib: number): ClusterProfile {
  return {
    distribution: "minikube",
    architectures: ["arm64"],
    allocatable: { cpuMillicores: 4000, memoryBytes: gib * GIB },
    storageClasses: [],
    ingressClasses: [],
    tools: { argocd: true, certManager: true, traefik: true },
  };
}

describe("serviceOffers", () => {
  it("offers what is not installed, with what comes along and its memory", () => {
    const installed = base({ name: "traefik" }, { name: "nexus" });

    expect(serviceOffers(BOOTSTRAP, installed, profile(20))).toEqual([
      {
        module: CATALOG[4],
        added: [CATALOG[2]],
        memoryBytes: 7 * GIB,
        missingBytes: 0,
      },
    ]);
  });

  it("offers a third service next to two that sleep in turn", () => {
    const catalog = [
      entry("traefik", 1),
      entry("nexus", 3, ["traefik"]),
      entry("gitlab", 4, ["traefik"]),
      { ...entry("monitoring", 2, ["traefik"]), offered: true },
    ];
    const missing = (idleAfter: number) =>
      serviceOffers(
        { ...BOOTSTRAP, catalog },
        base(
          { name: "traefik" },
          { name: "nexus", canSleep: true, asleep: true, idleAfter: 1800 },
          { name: "gitlab", canSleep: true, idleAfter },
        ),
        profile(10),
      )[0]?.missingBytes;

    // Argo CD 1 + traefik 1 + monitoring 2 + gitlab 4 = 8 Gio ; 11 si GitLab ne dort jamais.
    expect(missing(1800)).toBe(0);
    expect(missing(0)).toBe(GIB);
  });

  it("does not offer a withdrawn service, even when the platform knows it", () => {
    const catalog = [...CATALOG, entry("harbor", 1)];
    expect(
      serviceOffers({ ...BOOTSTRAP, catalog }, base(), profile(32)).map(
        ({ module }) => module.name,
      ),
    ).toEqual(["nexus", "gitlab"]);
  });

  it("tells when the cluster lacks memory, counting what is installed", () => {
    const installed = base({ name: "traefik" }, { name: "nexus" });

    // Argo CD 1 + traefik 1 + nexus 3 + gitlab 6 + base de données 1 = 12 Gio.
    expect(
      serviceOffers(BOOTSTRAP, installed, profile(11))[0]?.missingBytes,
    ).toBe(GIB);
    expect(
      serviceOffers(BOOTSTRAP, installed, profile(12))[0]?.missingBytes,
    ).toBe(0);
  });
});

describe("installRequest", () => {
  const nexus = { name: "nexus", url: "https://nexus.example.org" };
  const options = (installed: ClusterBase, bootstrap = BOOTSTRAP) =>
    installRequest("gitlab", bootstrap, installed).options;

  it("keeps what is installed, in the order of the catalog", () => {
    expect(
      installRequest(
        "gitlab",
        BOOTSTRAP,
        base({ name: "nexus" }, { name: "unknown" }),
      ).modules,
    ).toEqual(["traefik", "cloudnative-pg", "nexus", "gitlab"]);
  });

  it("reuses the last request", () => {
    const request = {
      modules: [],
      domain: "lab.example.org",
      actor: "ada",
      requestedAt: "",
      answered: true,
      accepted: true,
    };
    expect(
      installRequest("gitlab", { ...BOOTSTRAP, request }, base(nexus)).options,
    ).toEqual({ domain: "lab.example.org", issuer: undefined });
  });

  it("does not reuse the domain of a refused request", () => {
    const request = {
      modules: [],
      domain: "typo.example.com",
      actor: "ada",
      requestedAt: "",
      answered: true,
      accepted: false,
      error: "busy" as const,
    };
    expect(
      installRequest("gitlab", { ...BOOTSTRAP, request }, base(nexus)).options
        .domain,
    ).toBe("example.org");
    expect(
      installRequest(
        "gitlab",
        { ...BOOTSTRAP, request: { ...request, accepted: true } },
        { ...base(nexus), domain: "example.org" },
      ).options.domain,
    ).toBe("example.org");
  });

  it("keeps the certificates of devzone when the last request is forgotten", () => {
    expect(
      options(base({ name: "cert-manager", sync: "Synced" }, nexus)),
    ).toEqual({ domain: "example.org", issuer: "selfsigned" });
  });

  it("does not impose an issuer when cert-manager is not from devzone", () => {
    expect(
      options(base({ name: "cert-manager", sync: "External" }, nexus)),
    ).toEqual({ domain: "example.org", issuer: undefined });
  });

  it("gives the issuer an installed module requires", () => {
    const sso = {
      ...entry("sso", 1, ["traefik", "cert-manager"]),
      needsIssuer: true,
    };
    expect(
      options(base({ name: "sso", sync: "External" }, nexus), {
        ...BOOTSTRAP,
        catalog: [...CATALOG, sso],
      }).issuer,
    ).toBe("selfsigned");
  });

  it("invents no domain", () => {
    expect(options(base({ name: "traefik" })).domain).toBeUndefined();
  });
});
