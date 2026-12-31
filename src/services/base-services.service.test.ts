import catalog from "../../e2e/mock-api/catalog.json";
import { describe, expect, it } from "vitest";
import type { BaseModule, BaseModuleStatus, Cluster } from "@/models";
import {
  filterBaseServices,
  toBaseServices,
  withoutLinkedServices,
} from "./base-services.service";

function cluster(
  name: string,
  status: Cluster["status"],
  modules: BaseModuleStatus[],
): Cluster {
  return {
    id: `id-${name}`,
    name,
    environment: "dev",
    status,
    lastSeen: "2026-12-20T12:00:00Z",
    kubeVersion: "v1.31.0",
    nodes: [],
    base: { allowed: true, modules, catalog: catalog as BaseModule[] },
  };
}

const described = (name: string) =>
  catalog.find((entry) => entry.name === name) as BaseModule;

describe("base-services.service", () => {
  it("lists the modules of connected clusters with their state, address and entry point", () => {
    const services = toBaseServices([
      cluster("lab-2", "connected", [
        {
          name: "harbor",
          sync: "Synced",
          health: "Healthy",
          url: "https://harbor.example.org/",
        },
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
        progress: "healthy",
        url: undefined,
        about: described("traefik"),
      },
      {
        clusterId: "id-lab-2",
        clusterName: "lab-2",
        module: "harbor",
        progress: "healthy",
        url: "https://harbor.example.org/",
        about: described("harbor"),
      },
      {
        clusterId: "id-lab-2",
        clusterName: "lab-2",
        module: "kyverno",
        progress: "healthy",
        url: undefined,
        about: described("kyverno"),
      },
      {
        clusterId: "id-lab-2",
        clusterName: "lab-2",
        module: "traefik",
        progress: "syncing",
        url: undefined,
        about: described("traefik"),
      },
    ]);
  });

  it("shows modules installed outside devzone with their state", () => {
    const services = toBaseServices([
      cluster("mac", "connected", [
        { name: "traefik", sync: "External", health: "Healthy" },
        { name: "zitadel", sync: "External", health: "Degraded" },
      ]),
    ]);

    expect(services.map((s) => [s.module, s.progress])).toEqual([
      ["traefik", "healthy"],
      ["zitadel", "degraded"],
    ]);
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

describe("withoutLinkedServices", () => {
  it("drops the modules already shown as links, whatever the final slash", () => {
    const services = toBaseServices([
      cluster("lab", "connected", [
        { name: "gitlab", url: "https://gitlab.example.org/" },
        { name: "nexus", url: "https://nexus.example.org/" },
        { name: "traefik" },
      ]),
    ]);
    const links = [
      {
        name: "GitLab",
        description: "",
        group: "",
        url: "https://gitlab.example.org",
      },
    ];
    expect(withoutLinkedServices(services, links).map((s) => s.module)).toEqual(
      ["nexus", "traefik"],
    );
  });

  it("keeps a sleeping service: its link does not say why it is silent", () => {
    const url = "https://gitlab.example.org/";
    const services = toBaseServices([
      cluster("lab", "connected", [
        {
          name: "gitlab",
          sync: "Synced",
          health: "Healthy",
          url,
          asleep: true,
        },
      ]),
    ]);
    const links = [{ name: "GitLab", description: "", group: "", url }];
    expect(withoutLinkedServices(services, links)).toMatchObject([
      { module: "gitlab", progress: "asleep" },
    ]);
  });
});
