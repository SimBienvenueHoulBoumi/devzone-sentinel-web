import catalog from "../../../../e2e/mock-api/catalog.json";
import { describe, expect, it } from "vitest";
import type { BaseModule, Link } from "@/models";
import { installedServices } from "./installed-services";

function link(name: string, url: string): Link {
  return { name, description: "", group: "", url };
}

const CATALOG = catalog as BaseModule[];

describe("installedServices", () => {
  it("joins a link and its module by address, then by role", () => {
    const got = installedServices(
      [
        link("Packages", "https://nexus.example.org"),
        { ...link("Grafana", "http://metrics.lab"), roles: ["grafana-user"] },
        link("Argo CD", "https://argocd.example.org"),
      ],
      [
        { name: "nexus", url: "https://nexus.example.org/" },
        { name: "monitoring" },
        { name: "traefik" },
      ],
      CATALOG,
    );
    expect(got.map(({ link, module }) => [link?.name, module?.name])).toEqual([
      ["Packages", "nexus"],
      ["Grafana", "monitoring"],
      ["Argo CD", undefined],
    ]);
  });

  it("shows a service that has no link yet, but not a technical module", () => {
    expect(
      installedServices(
        [],
        [{ name: "gitlab" }, { name: "cert-manager" }],
        CATALOG,
      ),
    ).toEqual([{ link: null, module: { name: "gitlab" } }]);
  });

  it("sets apart what was installed without devzone", () => {
    const nexus = link("Nexus", "https://nexus.example.org");
    const outside = { name: "nexus", sync: "External" };
    expect(installedServices([nexus], [outside], CATALOG)).toEqual([
      { link: nexus, outside },
    ]);
    // Without a link too; but not a module the platform needs.
    expect(
      installedServices(
        [],
        [outside, { name: "cert-manager", sync: "External" }],
        CATALOG,
      ),
    ).toEqual([{ link: null, outside }]);
  });
});
