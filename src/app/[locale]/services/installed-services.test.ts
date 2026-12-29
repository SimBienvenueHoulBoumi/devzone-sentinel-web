import { describe, expect, it } from "vitest";
import type { Link } from "@/models";
import { installedServices } from "./installed-services";

function link(name: string, url: string): Link {
  return { name, description: "", group: "", url };
}

describe("installedServices", () => {
  it("joins a link and its module by address, then by name", () => {
    const got = installedServices(
      [
        link("Packages", "https://nexus.example.org"),
        link("Grafana", "https://metrics.example.org"),
        link("Argo CD", "https://argocd.example.org"),
      ],
      [
        { name: "nexus", url: "https://nexus.example.org/" },
        { name: "monitoring" },
        { name: "traefik" },
      ],
    );
    expect(got.map(({ link, module }) => [link?.name, module?.name])).toEqual([
      ["Packages", "nexus"],
      ["Grafana", "monitoring"],
      ["Argo CD", undefined],
    ]);
  });

  it("shows a service that has no link yet, but not a technical module", () => {
    expect(
      installedServices([], [{ name: "gitlab" }, { name: "cert-manager" }]),
    ).toEqual([{ link: null, module: { name: "gitlab" } }]);
  });

  it("leaves alone what was installed without devzone", () => {
    const nexus = link("Nexus", "https://nexus.example.org");
    expect(
      installedServices([nexus], [{ name: "nexus", sync: "External" }]),
    ).toEqual([{ link: nexus, module: undefined }]);
  });
});
