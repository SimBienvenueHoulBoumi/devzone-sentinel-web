import { describe, expect, it } from "vitest";
import type { Cluster } from "@/models";
import { filterBaseServices, toBaseServices } from "./base-services.service";

function cluster(
  name: string,
  status: Cluster["status"],
  modules: { name: string; sync?: string; health?: string }[],
): Cluster {
  return {
    id: `id-${name}`,
    name,
    environment: "dev",
    status,
    lastSeen: "2026-12-20T12:00:00Z",
    kubeVersion: "v1.31.0",
    nodes: [],
    base: { allowed: true, modules },
  };
}

describe("base-services.service", () => {
  it("keeps the operational modules of connected clusters with their entry point", () => {
    const services = toBaseServices([
      cluster("lab-2", "connected", [
        { name: "harbor", sync: "Synced", health: "Healthy" },
        { name: "kyverno", sync: "Synced", health: "Healthy" },
        { name: "traefik", sync: "OutOfSync", health: "Progressing" },
      ]),
      cluster("lab-1", "connected", [
        { name: "traefik", sync: "Synced", health: "Healthy" },
      ]),
      cluster("lab-3", "unreachable", [
        { name: "harbor", sync: "Synced", health: "Healthy" },
      ]),
    ]);

    expect(services).toEqual([
      {
        clusterId: "id-lab-1",
        clusterName: "lab-1",
        module: "traefik",
        entry: "http://traefik.traefik.svc",
      },
      {
        clusterId: "id-lab-2",
        clusterName: "lab-2",
        module: "harbor",
        entry: "http://harbor.harbor.svc",
      },
      {
        clusterId: "id-lab-2",
        clusterName: "lab-2",
        module: "kyverno",
        entry: undefined,
      },
    ]);
  });

  it("keeps modules installed outside devzone when they are healthy", () => {
    const services = toBaseServices([
      cluster("mac", "connected", [
        { name: "traefik", sync: "External", health: "Healthy" },
        { name: "zitadel", sync: "External", health: "Degraded" },
      ]),
    ]);

    expect(services.map((s) => s.module)).toEqual(["traefik"]);
  });

  it("filters by module or cluster name", () => {
    const services = toBaseServices([
      cluster("lab-1", "connected", [
        { name: "harbor", sync: "Synced", health: "Healthy" },
        { name: "kyverno", sync: "Synced", health: "Healthy" },
      ]),
    ]);
    expect(filterBaseServices(services, "HARB").map((s) => s.module)).toEqual([
      "harbor",
    ]);
    expect(filterBaseServices(services, "lab-1")).toHaveLength(2);
    expect(filterBaseServices(services, " ")).toHaveLength(2);
  });
});
