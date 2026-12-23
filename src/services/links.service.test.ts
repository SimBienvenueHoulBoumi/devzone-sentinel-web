import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// connection() n'a de sens que dans une vraie requête : il est neutralisé pour les tests unitaires.
vi.mock("next/server", () => ({
  connection: async () => undefined,
}));
import type { Link } from "@/models";

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

import { ForbiddenError } from "@/services/http";
import {
  filterGroups,
  getLinkGroups,
  groupLinks,
  UNGROUPED_LABEL,
} from "./links.service";
import { t } from "@/i18n/testing";

// Lien de test avec un nom, un groupe et une URL dérivés du nom.
function link(name: string, group: string): Link {
  return {
    name,
    description: `Desc ${name}`,
    group,
    url: `https://${name.toLowerCase()}.example.com`,
  };
}

describe("groupLinks", () => {
  it("groups by group and sorts groups and links by name", () => {
    const groups = groupLinks([
      link("Zeta", "Tools"),
      link("Alpha", "Tools"),
      link("Beta", "Apps"),
    ]);

    expect(groups.map((g) => g.name)).toEqual(["Apps", "Tools"]);
    expect(groups[1].links.map((l) => l.name)).toEqual(["Alpha", "Zeta"]);
  });

  it("puts links without group in the unnamed group, listed last", () => {
    const groups = groupLinks([
      link("Ungrouped", ""),
      link("Grouped", "Tools"),
    ]);

    expect(groups.map((g) => g.name)).toEqual(["Tools", UNGROUPED_LABEL]);
    expect(groups[1].links[0].name).toBe("Ungrouped");
  });

  it("returns an empty list without links", () => {
    expect(groupLinks([])).toEqual([]);
  });

  it("does not change the input array", () => {
    const input = [link("Zeta", "A"), link("Alpha", "A")];
    groupLinks(input);

    expect(input.map((l) => l.name)).toEqual(["Zeta", "Alpha"]);
  });
});

describe("getLinkGroups", () => {
  beforeEach(() => {
    process.env.SENTINEL_API_URL = "http://sentinel:8080";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches GET /api/links and returns the sorted groups", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([link("B", "Tools"), link("A", "Apps")]), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const groups = await getLinkGroups();

    expect(fetchMock.mock.calls[0][0]).toBe("http://sentinel:8080/api/links");
    expect(groups.map((g) => g.name)).toEqual(["Apps", "Tools"]);
  });

  it("passes ForbiddenError on a 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }),
        ),
    );

    await expect(getLinkGroups()).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("filterGroups", () => {
  const groups = [
    {
      name: "Outils",
      links: [
        {
          name: "Grafana",
          description: "Metrics",
          group: "Outils",
          url: "https://g",
        },
        {
          name: "Gitea",
          description: "Code repositories",
          group: "Outils",
          url: "https://t",
        },
      ],
    },
    {
      name: "Data",
      links: [
        {
          name: t("kit.registry"),
          description: "Images",
          group: "Data",
          url: "https://r",
        },
      ],
    },
  ];

  it("returns every group without a search", () => {
    expect(filterGroups(groups, "  ")).toBe(groups);
  });

  it("keeps the links whose name or description matches, ignoring accents and case", () => {
    const result = filterGroups(groups, "CODE");

    expect(result).toEqual([{ name: "Outils", links: [groups[0].links[1]] }]);
  });

  it("removes the groups left without links", () => {
    expect(filterGroups(groups, "grafana").map((group) => group.name)).toEqual([
      "Outils",
    ]);
  });
});
